/*
 * RENDERER: applies ops to a node tree and draws it with Bytes components.
 * Same interface as the old vanilla renderer: apply(ops), clear().
 * It never sees functions, only fn tickets, and hands events back via onInvoke.
 */
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { TooltipProvider } from '@bytes/src/components/Tooltip';
import { GenBlock, createGenClock } from './generation.jsx';
import './renderer.css';

export function createRenderer(container, onInvoke, opts) {
  const root = { id: 0, type: 'root', props: {}, children: [] };
  const nodes = new Map([[0, root]]);
  let version = 0;
  let touched = new Set();
  const listeners = new Set();
  const store = {
    subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); },
    get: () => version,
  };
  const ctx = { invoke: (fnId, args) => onInvoke(fnId, args) };
  // The generation reveal (generation.jsx): only when the caller asks for it, e.g. a live chat answer.
  let settledAll = false; // the answer has ended: every block is complete
  let lastId = 0; // the newest node: DIL writes in order, so only it and its ancestors are still being written
  let round = 0; // how many times a finished page has been opened again (resume())
  const gen = createGenClock(() => !!opts.animate?.() && !settledAll, {
    // ids of the nodes still being written (empty once the answer has ended)
    open() {
      const ids = new Set();
      if (settledAll) return ids;
      for (let nd = nodes.get(lastId); nd && nd.id !== 0; nd = nd.parent) ids.add(nd.id);
      return ids;
    },
    typeOf: (id) => nodes.get(id)?.type,
    settled: () => settledAll,
    round: () => round,
    reveal: opts.reveal ?? null,
  });

  const drop = (nd) => { nodes.delete(nd.id); nd.children.forEach(drop); };

  function Stage() {
    const v = useSyncExternalStore(store.subscribe, store.get);
    useLayoutEffect(() => {
      if (!opts.flash()) return;
      for (const id of touched) {
        const el = container.querySelector(`[data-node-id="${id}"]`);
        if (!el) continue;
        el.classList.remove('lk-flash'); void el.offsetWidth; el.classList.add('lk-flash');
      }
    }, [v]);
    return (
      <TooltipProvider>
        <div className="lk-stage @container flex flex-col gap-3">
          {root.children.map((n) => <GenBlock key={n.id} node={n} ctx={ctx} gen={gen} />)}
        </div>
      </TooltipProvider>
    );
  }
  const reactRoot = createRoot(container);
  reactRoot.render(<Stage />);

  return {
    apply(ops) {
      if (!ops.length) return;
      touched = new Set();
      for (const op of ops) {
        if (op.op === 'CREATE') { nodes.set(op.id, { id: op.id, type: op.type, text: op.text, props: {}, children: [], parent: null }); lastId = Math.max(lastId, op.id); continue; }
        const nd = nodes.get(op.id);
        if (!nd) continue;
        if (op.op === 'SET') {
          if (op.prop === 'text') nd.text = op.value;
          else nd.props = { ...nd.props, [op.prop]: op.value };
          touched.add(op.id);
        } else if (op.op === 'PLACE') {
          const parent = nodes.get(op.parent);
          if (!parent) continue;
          // a keyed node moving within (or between) parents: take it out of where it was first
          if (nd.parent) nd.parent.children = nd.parent.children.filter((c) => c !== nd);
          parent.children = [...parent.children];
          parent.children.splice(op.index, 0, nd);
          nd.parent = parent;
        } else if (op.op === 'REMOVE') {
          if (nd.parent) nd.parent.children = nd.parent.children.filter((c) => c !== nd);
          drop(nd);
        }
      }
      version++;
      listeners.forEach((l) => l());
    },
    clear() {
      for (const nd of root.children) drop(nd);
      root.children = [];
      nodes.set(0, root);
      lastId = 0;
      version++;
      listeners.forEach((l) => l());
    },
    // the answer has ended: reveal whatever is still waiting
    settle() {
      if (settledAll) return;
      settledAll = true;
      version++;
      listeners.forEach((l) => l());
    },
    // A page that lives on (the voice page) is written again after it ended: what's on screen stays
    // as it is, and pieces born from here on play their intro. settle() ends the round.
    resume() {
      if (!settledAll) return;
      settledAll = false;
      round++;
      version++;
      listeners.forEach((l) => l());
    },
    isEmpty: () => root.children.length === 0,
    count: () => [...nodes.values()].filter((n) => n.id !== 0 && n.text == null).length, // components on screen, not text runs or the root
    destroy: () => reactRoot.unmount(),
  };
}
