/*
 * RUNTIME: runs the program, keeps hook state in keyed slots, diffs the new
 * tree against the last one and emits ops. Functions never leave the runtime:
 * the renderer sees "fn#1". Runs inside the locked-down worker (worker.js) or,
 * with the sandbox off, on the page.
 *
 * Composites are pre-written DIL components (catalog kind "composite"). They
 * arrive compiled, once, and the program uses them by name like any tag.
 */
export function createRuntime(hooks = {}) {
  const Fragment = Symbol('Fragment');
  const MakeFn = hooks.makeFunction || Function; // the worker passes in a copy saved before lockdown
  let store = new Map(), setters = new Map();
  const fnToId = new Map(), idToFn = new Map();
  const composites = {};
  let fnSeq = 0, nodeSeq = 0, slot = 0, dirty = false;
  let constants = {}, appData = {};
  let rootEl = null, code = null;
  let tree = [];

  const DIL = {
    useState(init, opts) {
      const key = opts && opts.key != null ? String(opts.key) : `slot${slot}`;
      slot++;
      if (!store.has(key)) store.set(key, init);
      if (!setters.has(key)) setters.set(key, (v) => {
        const prev = store.get(key);
        const next = typeof v === 'function' ? v(prev) : v;
        if (Object.is(prev, next)) return;
        store.set(key, next); dirty = true;
      });
      return [store.get(key), setters.get(key)];
    },
    useConstants: () => constants,
    useAppData: (sel) => sel(appData),
    render(el) { rootEl = el; },
  };
  const __dil = { Fragment, jsx: (type, props, ...children) => ({ type, props: props || {}, children }) };
  const GenUI = {
    issueNewTurn: (text) => hooks.onModelCall && hooks.onModelCall(String(text)),
    copy: (t) => hooks.onAction && hooks.onAction('copy', t),
    openUrl: (u) => hooks.onAction && hooks.onAction('openUrl', u),
    openEntityDetail: (e) => hooks.onAction && hooks.onAction('openEntityDetail', e),
  };

  function expand(v, out) {
    if (v == null || v === false || v === true) return;
    if (Array.isArray(v)) { v.forEach((x) => expand(x, out)); return; }
    if (typeof v === 'string' || typeof v === 'number') { out.push({ type: 'text', text: String(v), props: {}, children: [] }); return; }
    if (typeof v.type === 'function') { slot = 0; expand(v.type(v.props), out); return; }
    if (v.type === Fragment) { v.children.forEach((c) => expand(c, out)); return; }
    if (composites[v.type]) { // a composite's key goes on the first part it expands to
      const at = out.length;
      expand(composites[v.type]({ ...v.props, children: v.children }), out);
      if (v.props.key != null && out[at]) out[at].key = String(v.props.key);
      return;
    }
    if (v.type === 'AsyncImage') { // server-defined: placeholder until the server patches a result into appData
      const results = (appData.opGenui && appData.opGenui.componentResults) || {};
      const r = results[v.props.id];
      const img = r && r.state && !r.state.is_loading && r.state.images && r.state.images[0];
      out.push({ type: 'image', text: null, props: { aspectRatio: v.props.aspectRatio, maxWidth: v.props.maxWidth, alt: v.props.query, src: img ? img.url : undefined, loading: !img }, children: [] });
      return;
    }
    const kids = [];
    v.children.forEach((c) => expand(c, kids));
    out.push({ type: v.type, text: null, props: v.props, children: kids, key: v.props.key != null ? String(v.props.key) : undefined });
  }
  function ser(v) {
    if (typeof v !== 'function') return v;
    if (!fnToId.has(v)) { fnSeq++; fnToId.set(v, fnSeq); idToFn.set(fnSeq, v); }
    return { fn: fnToId.get(v) };
  }
  function serProps(p) {
    const o = {};
    for (const k in p) if (k !== 'key' && p[k] !== undefined) o[k] = ser(p[k]);
    return o;
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  function create(parent, index, v, ops) {
    const id = ++nodeSeq;
    const props = serProps(v.props);
    ops.push({ op: 'CREATE', id, type: v.type, text: v.text });
    for (const k in props) ops.push({ op: 'SET', id, prop: k, value: props[k] });
    ops.push({ op: 'PLACE', id, parent, index });
    distinctKeys(v.children);
    const children = v.children.map((c, j) => create(id, j, c, ops));
    return { id, type: v.type, text: v.text, props, children, key: v.key };
  }
  /*
   * Diff one parent's children. Keyed children (an id in the DIL) match by key
   * wherever they sit, so inserting or moving parts keeps the others as they
   * are; unkeyed children match by position, as before. Ops apply in order:
   * removals first, then each position is filled by a reused node (PLACE when
   * it has to move) or a new one (CREATE + PLACE).
   */
  // A loop repeats its template's id; number repeated keys by position so every copy stays distinct.
  function distinctKeys(list) {
    const seen = new Map();
    for (const v of list) {
      if (v.key == null) continue;
      const base = v.key.split('#')[0];
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      v.key = n ? `${base}#${n}` : base;
    }
  }
  function reconcile(parent, old, next, ops) {
    distinctKeys(next);
    const byKey = new Map(old.filter((o) => o.key != null).map((o) => [o.key, o]));
    const fits = (o, v) => o && o.type === v.type && (o.text == null) === (v.text == null) && (o.key ?? null) === (v.key ?? null);
    const match = next.map((v, ix) => {
      const o = v.key != null ? byKey.get(v.key) : old[ix];
      return fits(o, v) ? o : null;
    });
    const used = new Set(match.filter(Boolean));
    for (const o of old) if (!used.has(o)) ops.push({ op: 'REMOVE', id: o.id });
    const live = old.filter((o) => used.has(o)); // the parent's children as the renderer will hold them
    return next.map((v, ix) => {
      const o = match[ix];
      if (!o) { const n = create(parent, ix, v, ops); live.splice(ix, 0, n); return n; }
      if (live[ix] !== o) { live.splice(live.indexOf(o), 1); live.splice(ix, 0, o); ops.push({ op: 'PLACE', id: o.id, parent, index: ix }); }
      const props = serProps(v.props);
      for (const k of new Set([...Object.keys(o.props), ...Object.keys(props)])) {
        if (!same(o.props[k], props[k])) ops.push({ op: 'SET', id: o.id, prop: k, value: props[k] });
      }
      if (v.text != null && v.text !== o.text) ops.push({ op: 'SET', id: o.id, prop: 'text', value: v.text });
      const n = { id: o.id, type: v.type, text: v.text, props, key: v.key, children: reconcile(o.id, o.children, v.children, ops) };
      live[ix] = n;
      return n;
    });
  }
  function render() {
    if (!rootEl) return [];
    const out = [];
    expand(rootEl, out);
    const ops = [];
    if (!tree.length) nodeSeq = 0;
    tree = reconcile(0, tree, out, ops);
    return ops;
  }

  return {
    // compiled composite sources, once per runtime: { Name: code }
    defineComposites(sources) {
      const errors = [];
      for (const [name, src] of Object.entries(sources)) {
        try { composites[name] = new MakeFn('DIL', '__dil', 'GenUI', src)(DIL, __dil, GenUI); }
        catch (e) { errors.push(`${name}: ${e.message}`); }
      }
      return { ops: [], error: errors.length ? 'Composite failed to load: ' + errors.join('; ') : null };
    },
    // new program and/or constants and server data
    load(c, opts = {}) {
      const prev = { rootEl, code, constants, appData };
      let error = null;
      if (c.constants) constants = c.constants;
      if (c.appData) appData = c.appData;
      if (c.code != null && c.code !== code) { // no code = constants/data-only patch
        try {
          const extra = hooks.extraGlobals || {};
          const fn = new MakeFn('DIL', '__dil', 'GenUI', ...Object.keys(extra), c.code);
          if (opts.stableKeys === false && code !== null) { store = new Map(); setters = new Map(); }
          fn(DIL, __dil, GenUI, ...Object.values(extra));
          code = c.code;
        } catch (e) {
          ({ rootEl, code, constants, appData } = prev);
          error = 'New program failed (' + e.message + '). Keeping the last working program.';
        }
      }
      try { return { ops: render(), error }; }
      catch (e) {
        ({ rootEl, code, constants, appData } = prev);
        let ops = [];
        try { ops = render(); } catch (_) { /* keep whatever is on screen */ }
        return { ops, error: 'New program threw while rendering (' + e.message + '). Keeping the last working program.' };
      }
    },
    // an event from the renderer: fn#id(args)
    invoke(id, args) {
      const f = idToFn.get(id);
      if (!f) return { ops: [], error: `fn#${id} is not registered` };
      dirty = false;
      let error = null;
      try { f(...args); } catch (e) { error = 'Handler stopped: ' + e.message; } // state set before the throw still counts
      if (!dirty) return { ops: [], error };
      try { return { ops: render(), error }; } catch (e) { return { ops: [], error: e.message }; }
    },
    reset() { store = new Map(); setters = new Map(); try { return { ops: render() }; } catch (e) { return { ops: [], error: e.message }; } },
    state: () => Object.fromEntries(store),
  };
}
