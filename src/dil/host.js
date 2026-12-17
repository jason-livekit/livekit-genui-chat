/* The page's side of the boundary. Same calls either way; only the worker
   version actually crosses into another room. */
import { createRuntime } from './runtime.js';
import RuntimeWorker from './worker.js?worker&inline';

export function createHost(useWorker, hooks, compositeSources) {
  if (!useWorker) {
    const rt = createRuntime({ onModelCall: hooks.onModelCall, onAction: hooks.onAction, extraGlobals: { fetch: hooks.pageFetch } });
    const wrap = (r) => Promise.resolve({ ops: r.ops, error: r.error, state: rt.state() });
    const ready = wrap(rt.defineComposites(compositeSources));
    return { worker: false, ready, load: (c, o) => wrap(rt.load(c, o)), invoke: (id, a) => wrap(rt.invoke(id, a)), reset: () => wrap(rt.reset()), dispose() {} };
  }
  const pending = new Map();
  let w, seq = 0;
  function spawn() {
    w = new RuntimeWorker();
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type !== 'result') return hooks.onWorkerMessage(m);
      const p = pending.get(m.seq);
      if (p) { clearTimeout(p.timer); pending.delete(m.seq); p.resolve(m); }
    };
    w.onerror = (e) => { e.preventDefault(); hooks.onWorkerError(e.message || 'worker error'); };
    w.postMessage({ type: 'composites', sources: compositeSources, seq: 0 });
  }
  // watchdog: a worker that doesn't answer in 2s is replaced, and its state is lost
  function restart() {
    w.terminate(); spawn();
    const waiting = [...pending.values()]; pending.clear();
    waiting.forEach((p) => { clearTimeout(p.timer); p.resolve({ ops: [], state: {}, restarted: true, error: 'The worker did not answer within 2s. The watchdog replaced it; its state is gone.' }); });
  }
  function send(msg) {
    return new Promise((resolve) => {
      const s = ++seq;
      pending.set(s, { resolve, timer: setTimeout(restart, 2000) });
      w.postMessage({ ...msg, seq: s });
    });
  }
  spawn();
  return {
    worker: true,
    ready: Promise.resolve({ ops: [] }),
    load: (c, o) => send({ type: 'load', c, opts: o }),
    invoke: (id, args) => send({ type: 'invoke', id, args }),
    reset: () => send({ type: 'reset' }),
    dispose() { pending.forEach((p) => clearTimeout(p.timer)); pending.clear(); w.terminate(); },
  };
}
