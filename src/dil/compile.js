import { CATALOG, allowed } from '../catalog/catalog.js';

function skipString(src, j) {
  const q = src[j];
  for (let k = j + 1; k < src.length; k++) {
    if (src[k] === '\\') { k++; continue; }
    if (src[k] === q) return k;
  }
  return -1;
}
// index of the "}" matching the "{" at start, or -1 if it hasn't arrived yet
function findBraceEnd(src, start) {
  let depth = 0;
  for (let j = start; j < src.length; j++) {
    const c = src[j];
    if (c === '"' || c === "'" || c === '`') { const k = skipString(src, j); if (k < 0) return -1; j = k; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return j; }
  }
  return -1;
}

/* ============================================================
   PARSER: tolerant of a cut-off stream.
   - unfinished {@body}, tag or block tag  -> dropped
   - open element / block with content     -> auto-closed
   - open element / block without content  -> dropped
   - partial text                          -> kept
   Every cut is recorded in recoveryDiagnostics.
   ============================================================ */
export function parseDIL(src) {
  const n = src.length;
  let i = 0;
  const recovery = [];
  const cut = (code, at, note, dropped) => recovery.push({ code, at, note, dropped });

  const atBlockTag = () => src[i] === '{' && (src[i + 1] === '#' || src[i + 1] === ':' || src[i + 1] === '/');
  const atBody = () => src[i] === '{' && (src.startsWith('{@body', i) || (n - i < 6 && '{@body'.startsWith(src.slice(i))));
  // {@body stmt}: null once the input is used up (a cut is recorded when it isn't finished yet)
  function readBody() {
    const end = findBraceEnd(src, i);
    if (end < 0) { cut('unterminated_braced_value', i, '{@body} statement dropped until it is complete', true); i = n; return null; }
    const node = { k: 'body', code: src.slice(i + 1, end).replace(/^@body\s*/, '').trim(), at: i };
    i = end + 1;
    return node;
  }

  // {#if c} {:else if c} {:else} {/if} {#each list as item, i} {/each}
  function readBlockTag() {
    const end = findBraceEnd(src, i);
    if (end < 0) return { partial: true };
    const inner = src.slice(i + 1, end).trim();
    let m;
    if ((m = /^#if\s+([\s\S]+)$/.exec(inner))) return { kind: 'if', cond: m[1].trim(), end };
    if ((m = /^:else\s+if\s+([\s\S]+)$/.exec(inner))) return { kind: 'elseif', cond: m[1].trim(), end };
    if (/^:else$/.test(inner)) return { kind: 'else', end };
    if (/^\/if$/.test(inner)) return { kind: '/if', end };
    if ((m = /^#each\s+([\s\S]+?)\s+as\s+([A-Za-z_$][\w$]*)(?:\s*,\s*([A-Za-z_$][\w$]*))?$/.exec(inner))) return { kind: 'each', expr: m[1].trim(), item: m[2], index: m[3], end };
    if (/^\/each$/.test(inner)) return { kind: '/each', end };
    return { kind: 'unknown', end };
  }

  function parseInline(stop) {
    const out = [];
    let buf = '', bold = null;
    const flush = () => { if (buf) { (bold ? bold.children : out).push({ k: 'text', value: buf }); buf = ''; } };
    while (i < n && !stop() && !atBlockTag()) {
      if (src[i] === '*' && src[i + 1] === '*') {
        flush();
        if (bold) { if (bold.children.length) out.push(bold); bold = null; }
        else bold = { k: 'bold', children: [] };
        i += 2; continue;
      }
      if (src[i] === '*' && i === n - 1) { i++; break; } // maybe the first half of "**": hold it back
      if (src[i] === '`') { // `inline code`
        const k = src.indexOf('`', i + 1);
        if (k < 0) { buf += src.slice(i + 1); i = n; break; }
        flush();
        (bold ? bold.children : out).push({ k: 'code', value: src.slice(i + 1, k) });
        i = k + 1; continue;
      }
      if (src[i] === '{') {
        const end = findBraceEnd(src, i);
        if (end < 0) { cut('unterminated_braced_value', i, '{expression} dropped until its closing brace arrives', true); i = n; break; }
        flush();
        (bold ? bold.children : out).push({ k: 'expr', code: src.slice(i + 1, end).trim() });
        i = end + 1; continue;
      }
      buf += src[i++];
    }
    flush();
    if (bold && bold.children.length) out.push(bold); // open **bold** with content: auto-closed
    return out;
  }

  // JSX whitespace: text spanning lines is trimmed per line, blank lines removed
  function jsxTrim(t) {
    if (!t.includes('\n')) return t;
    const lines = t.split('\n');
    return lines.map((l, ix) => {
      if (ix > 0) l = l.replace(/^\s+/, '');
      if (ix < lines.length - 1) l = l.replace(/\s+$/, '');
      return l;
    }).filter(Boolean).join(' ');
  }

  function classify(name, code) {
    if (/^-?\d+(\.\d+)?$/.test(code)) return { name, kind: 'lit', value: Number(code) };
    if (code === 'true' || code === 'false') return { name, kind: 'lit', value: code === 'true' };
    if (/^"[^"]*"$/.test(code) || /^'[^']*'$/.test(code)) return { name, kind: 'lit', value: code.slice(1, -1) };
    return { name, kind: 'expr', code };
  }

  function parseElement() {
    const start = i;
    const m = /^<([A-Za-z][\w.]*)/.exec(src.slice(i, i + 64));
    if (!m) {
      if (i === n - 1) cut('unterminated_tag', start, 'partial tag dropped', true);
      i++; return null;
    }
    i += m[0].length;
    const el = { k: 'el', tag: m[1], attrs: [], children: [], at: start };
    const unfinished = () => { cut('unterminated_tag', start, `<${el.tag}> dropped: tag not finished`, true); i = n; return null; };
    for (;;) {
      while (i < n && /\s/.test(src[i])) i++;
      if (i >= n) return unfinished();
      if (src[i] === '/') {
        if (src[i + 1] === '>') { i += 2; return el; }
        if (i + 1 >= n) return unfinished();
        i++; continue;
      }
      if (src[i] === '>') { i++; break; }
      const am = /^[A-Za-z_][\w-]*/.exec(src.slice(i, i + 64));
      if (!am) { i++; continue; }
      const name = am[0];
      i += name.length;
      if (src[i] === '=') {
        i++;
        if (i >= n) return unfinished();
        if (src[i] === '"' || src[i] === "'") {
          const k = skipString(src, i);
          if (k < 0) return unfinished();
          el.attrs.push({ name, kind: 'lit', value: src.slice(i + 1, k) });
          i = k + 1;
        } else if (src[i] === '{') {
          const k = findBraceEnd(src, i);
          if (k < 0) return unfinished();
          el.attrs.push(classify(name, src.slice(i + 1, k).trim()));
          i = k + 1;
        } else i++;
      } else {
        el.attrs.push({ name, kind: 'lit', value: true });
      }
    }
    const r = parseSeq('el', ['close']);
    el.children = r.kids;
    if (r.term !== 'close') {
      if (!el.children.length) { cut('unclosed_block', start, `<${el.tag}> is open but has no content yet, so it is dropped`, true); return null; }
      cut('unclosed_block', start, `<${el.tag}> auto-closed`, false);
    }
    return el;
  }

  function parseControl(bt, mode, start) {
    let node, closed = false;
    if (bt.kind === 'each') {
      const r = parseSeq(mode, ['/each']);
      node = { k: 'each', expr: bt.expr, item: bt.item, index: bt.index, children: r.kids, at: start };
      closed = r.term === '/each';
    } else {
      node = { k: 'if', branches: [], elseKids: null, at: start };
      let cond = bt.cond;
      for (;;) {
        const r = parseSeq(mode, ['elseif', 'else', '/if']);
        node.branches.push({ cond, children: r.kids });
        if (r.term === 'elseif') { cond = r.tag.cond; continue; }
        if (r.term === 'else') {
          const r2 = parseSeq(mode, ['/if']);
          node.elseKids = r2.kids;
          closed = r2.term === '/if';
        } else closed = r.term === '/if';
        break;
      }
    }
    if (!closed) {
      const name = bt.kind === 'each' ? '{#each}' : '{#if}';
      const hasContent = node.k === 'each' ? node.children.length : node.branches.some((b) => b.children.length) || (node.elseKids && node.elseKids.length);
      if (!hasContent) { cut('unclosed_block', start, `${name} has no content yet, so it is dropped`, true); return null; }
      cut('unclosed_block', start, `${name} auto-closed`, false);
    }
    return node;
  }

  // One sequence of children. mode 'top' = Markdown lines; 'el' = inside a tag.
  // Returns at a terminator from `terms` (consumed), at a parent's closing tag
  // ('parent', not consumed), or at the end of the input (term null).
  function parseSeq(mode, terms) {
    const kids = [];
    while (i < n) {
      if (atBlockTag()) {
        const start = i;
        const bt = readBlockTag();
        if (bt.partial) { cut('unterminated_braced_value', start, 'block tag dropped until its closing brace arrives', true); i = n; break; }
        if (terms.includes(bt.kind)) { i = bt.end + 1; return { kids, term: bt.kind, tag: bt }; }
        i = bt.end + 1;
        if (bt.kind === 'if' || bt.kind === 'each') { const node = parseControl(bt, mode, start); if (node) kids.push(node); }
        continue; // a stray closer is skipped
      }
      if (mode === 'el') {
        if (src[i] === '<') {
          if (i + 1 >= n) { cut('unterminated_tag', i, 'partial tag dropped', true); i = n; break; }
          if (src[i + 1] === '/') {
            if (!terms.includes('close')) return { kids, term: 'parent' };
            const m = /^<\/([A-Za-z][\w.]*)?\s*(>)?/.exec(src.slice(i, i + 64));
            if (!m[2]) { cut('unterminated_tag', i, 'closing tag not finished yet', true); i = n; break; }
            i += m[0].length;
            return { kids, term: 'close' };
          }
          const child = parseElement();
          if (child) kids.push(child);
          continue;
        }
        if (atBody()) { const b = readBody(); if (!b) break; kids.push(b); continue; }
        for (const k of parseInline(() => src[i] === '<' || atBody())) {
          if (k.k === 'text') { const t = jsxTrim(k.value); if (t) kids.push({ k: 'text', value: t }); }
          else kids.push(k);
        }
        continue;
      }
      // ---- top level: Markdown lines
      const c = src[i];
      if (c === '\n' || c === ' ' || c === '\t' || c === '\r') { i++; continue; }
      if (atBody()) { const b = readBody(); if (!b) break; kids.push(b); continue; }
      if (c === '<') {
        if (src[i + 1] === '/') {
          const m = /^<\/[A-Za-z][\w.]*\s*>/.exec(src.slice(i, i + 64));
          if (!m) { cut('unterminated_tag', i, 'partial tag dropped', true); i = n; break; }
          i += m[0].length; continue;
        }
        const el = parseElement();
        if (el) kids.push(el);
        continue;
      }
      if (c === '#') {
        let j = i; while (src[j] === '#') j++;
        if (j >= n) { i = n; break; } // only "#"s so far: nothing to show yet
        if (src[j] === ' ') {
          const level = j - i; i = j + 1;
          const inl = parseInline(() => src[i] === '\n');
          if (inl.length) kids.push({ k: 'heading', level, children: inl });
          continue;
        }
      }
      const inl = parseInline(() => src[i] === '\n');
      if (inl.length) kids.push({ k: 'para', children: inl });
    }
    return { kids, term: null };
  }

  const { kids } = parseSeq('top', []);
  return { nodes: kids, recovery };
}

/* ============================================================
   COMPILER: AST -> JS program + constants table.
   Model-written code is wrapped in __dilSafe and marked with
   \u0001…\u0002 so the UI can highlight it (markers are stripped
   from the code that actually runs).

   opts.composite = 'Name' compiles a pre-written composite instead:
   a component function of (props), constants inlined.
   ============================================================ */
export function compileDIL(src, opts = {}) {
  const { nodes, recovery } = parseDIL(src);
  const diagnostics = [];
  const constants = {};
  let ci = 0;
  const constRef = (s) => { const k = String(ci++); constants[k] = s; return `__dilConstants["${k}"]`; };
  // {turn448791product0.price} -> read from the tool results the server attaches, never retyped by the model
  const bindRefs = (code) => code.replace(/\b(turn\d+[A-Za-z_]+\d*)\b/g, '__dilModelDataBindings["$1"]');
  const model = (code) => '\u0001' + bindRefs(code) + '\u0002';
  const asExpr = (code) => (code.trim().startsWith('{') ? '(' + model(code) + ')' : model(code));
  const asyncRequests = [];
  const lit = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));
  const pad = (d) => '  '.repeat(d);

  function jsx(type, props, kids, block) {
    return {
      block,
      render(d) {
        const head = `__dil.jsx(${type}, ${props}`;
        if (!kids.length) return head + ')';
        if (kids.some((k) => k.block)) return head + ',\n' + kids.map((k) => pad(d + 1) + k.render(d + 1)).join(',\n') + ')';
        return head + ', ' + kids.map((k) => k.render(d)).join(', ') + ')';
      },
    };
  }
  const leaf = (s) => ({ block: false, render: () => s });
  const genKids = (kids) => kids.map(genNode).filter(Boolean);
  const frag = (kids) => jsx('__dil.Fragment', 'null', genKids(kids), true);

  function genEl(node) {
    const entry = CATALOG[node.tag];
    if (!entry) { diagnostics.push({ code: 'unknown_component', at: node.at, note: `<${node.tag}> is not in the catalog, so it is dropped` }); return null; }
    const spec = entry.props;
    const parts = [];
    let hasExpr = false;
    if (node.tag === 'AsyncImage') {
      const id = 'AsyncImage' + asyncRequests.length;
      parts.push(`id: "${id}"`);
      const q = node.attrs.find((a) => a.name === 'query' && a.kind === 'lit');
      asyncRequests.push({ id, query: q ? String(q.value) : '' });
    }
    for (const a of node.attrs) {
      // a literal id is the element's stable identity (the runtime's key), not a prop
      if (a.name === 'id' && a.kind === 'lit' && typeof a.value === 'string') { parts.push(`key: ${lit(a.value)}`); continue; }
      const ps = spec[a.name];
      if (!ps) { diagnostics.push({ code: 'unknown_prop', at: node.at, note: `<${node.tag}> has no "${a.name}" prop; stripped` }); continue; }
      if (a.kind === 'expr') { hasExpr = true; parts.push(`${a.name}: ${model(a.code)}`); continue; }
      if (!allowed(ps, a.value)) { diagnostics.push({ code: 'invalid_literal', at: node.at, note: `${a.name}=${JSON.stringify(a.value)} is not allowed on <${node.tag}>; stripped` }); continue; }
      parts.push(`${a.name}: ${lit(a.value)}`);
    }
    const props = parts.length ? `{ ${parts.join(', ')} }` : 'null';
    const j = jsx(JSON.stringify(node.tag), props, genKids(node.children), !entry.inline);
    if (!hasExpr) return j;
    return { block: j.block, render: (d) => `__dilSafe(() => ${j.render(d)}, null)` };
  }

  function genIf(node) {
    const branches = node.branches.map((b) => ({ cond: b.cond, f: frag(b.children) }));
    const other = node.elseKids ? frag(node.elseKids) : null;
    return {
      block: true,
      render(d) {
        const parts = branches.map((b) => `(${model(b.cond)}) ? ${b.f.render(d)}`);
        return `__dilSafe(() => ${parts.join(' : ')} : ${other ? other.render(d) : 'null'}, null)`;
      },
    };
  }
  function genEach(node) {
    const f = frag(node.children);
    const params = node.index ? `${node.item}, ${node.index}` : node.item;
    return { block: true, render: (d) => `__dilSafe(() => (${model(node.expr)}).map((${params}) => ${f.render(d)}), null)` };
  }

  function genNode(node) {
    switch (node.k) {
      case 'text': return leaf(constRef(node.value));
      case 'expr': return leaf(`__dilSafe(() => ${asExpr(node.code)}, null)`);
      case 'bold': return jsx('"bold"', 'null', genKids(node.children), false);
      case 'code': return jsx('"code"', 'null', [leaf(constRef(node.value))], false);
      case 'heading': return jsx('"title"', `{ size: "${['xl', 'lg', 'md', 'sm'][Math.min(node.level, 4) - 1]}" }`, genKids(node.children), true);
      case 'para': return jsx('"text"', 'null', genKids(node.children), true);
      case 'el': return genEl(node);
      case 'if': return genIf(node);
      case 'each': return genEach(node);
      default: return null;
    }
  }

  function compileBody(code) {
    const st = code.replace(/;\s*$/, '');
    let m = /^const\s*\[\s*([A-Za-z_$][\w$]*)\s*,\s*([A-Za-z_$][\w$]*)\s*\]\s*=\s*DIL\.useState\(([\s\S]*)\)$/.exec(st);
    if (m) return `const [${m[1]}, ${m[2]}] = DIL.useState(${model(m[3].trim())}, { key: "${m[1]}" });`;
    m = /^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([\s\S]+)$/.exec(st);
    if (m) return `const ${m[1]} = __dilSafe(() => ${asExpr(m[2].trim())}, undefined);`;
    return `__dilSafe(() => { ${model(st)} }, undefined);`;
  }

  // {@body} runs once per render at the top, wherever it was written. Inside {#each}/{#if}
  // it can't: a hook in a loop or branch breaks React, and the loop variable isn't in scope there.
  const hoisted = [];
  const collect = (list, inBlock) => list.forEach((nd) => {
    if (nd.k === 'body') {
      if (inBlock) diagnostics.push({ code: 'body_in_block', at: nd.at, note: '{@body} inside {#each} or {#if} is dropped; put it before the block' });
      else hoisted.push(nd);
    } else if (nd.k === 'el') collect(nd.children, inBlock);
    else if (nd.k === 'each') collect(nd.children, true);
    else if (nd.k === 'if') { nd.branches.forEach((b) => collect(b.children, true)); if (nd.elseKids) collect(nd.elseKids, true); }
  });
  collect(nodes, false);
  const body = hoisted.map((nd) => compileBody(nd.code));
  const kids = nodes.filter((nd) => nd.k !== 'body').map(genNode).filter(Boolean);
  const ret = jsx('__dil.Fragment', 'null', kids, true).render(1);

  const safeFn = ['function __dilSafe(evaluate, failureValue) {', '  try { return evaluate(); } catch { return failureValue; }', '}'];
  const display = opts.composite
    ? [
        ...safeFn,
        `return function ${opts.composite}(props) {`,
        `  const __dilConstants = ${JSON.stringify(constants)};`,
        '  const __dilModelDataBindings = {};',
        ...body.map((b) => '  ' + b),
        '  return ' + ret + ';',
        '};',
      ].join('\n')
    : [
        ...safeFn,
        'DIL.render(__dil.jsx(() => {',
        '  const __dilConstants = DIL.useConstants();',
        '  const __dilModelDataBindings = DIL.useAppData((appData) => appData.opGenui?.modelDataBindings ?? {});',
        ...body.map((b) => '  ' + b),
        '  return ' + ret + ';',
        `}, { key: "body:${body.length}" }));`,
      ].join('\n');

  return {
    code: display.replace(/[\u0001\u0002]/g, ''),
    display,
    constants,
    appData: { opGenui: { componentResults: {}, modelDataBindings: {} } },
    recovery,
    diagnostics,
    fallback: fallbackMarkdown(nodes),
    asyncRequests,
  };
}

// Markdown for clients that can't run the program (and, for LiveKit, SIP callers). Computed values are omitted.
export function fallbackMarkdown(nodes) {
  const skip = (tag) => !CATALOG[tag] || CATALOG[tag].interactive; // controls mean nothing as plain text
  const inl = (kids) => kids.map((k) =>
    k.k === 'text' ? k.value
      : k.k === 'code' ? '`' + k.value + '`'
      : k.k === 'bold' ? `**${inl(k.children)}**`
      : k.k === 'el' && !skip(k.tag) ? inl(k.children)
      : ''
  ).join('');
  const out = [];
  const el = (node) => {
    if (skip(node.tag)) return;
    if (node.tag === 'title') { out.push('**' + inl(node.children).trim() + '**'); return; }
    if (node.tag === 'text' || node.tag === 'badge') { out.push(inl(node.children).trim()); return; }
    node.children.forEach((c) => (c.k === 'el' ? el(c) : c.k === 'text' || c.k === 'bold' ? out.push(inl([c]).trim()) : null));
  };
  for (const node of nodes) {
    if (node.k === 'heading') out.push('#'.repeat(node.level) + ' ' + inl(node.children).trim());
    else if (node.k === 'para') out.push(inl(node.children).trim());
    else if (node.k === 'el') el(node);
  }
  return out.filter(Boolean).join('\n\n');
}
