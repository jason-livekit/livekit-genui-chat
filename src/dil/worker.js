/*
 * WORKER: the windowless room. The runtime runs here after the room is locked
 * down. The only way in or out is the note slot we keep for ourselves.
 */
import { createRuntime } from './runtime.js';

// keep private copies of the few things we need, then take them away from everyone else
const post = self.postMessage.bind(self);
const listen = self.addEventListener.bind(self);
const MakeFunction = Function;

const report = (api, detail) => { try { post({ type: 'blocked', api, detail: detail == null ? '' : String(detail) }); } catch (_) { /* nothing to do */ } };
const stub = (api) => function (arg) { report(api, arg); throw new TypeError(api + ' is not available inside the sandbox'); };
const strip = (name, value) => {
  for (let o = self; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) {
    if (Object.prototype.hasOwnProperty.call(o, name)) {
      try { Object.defineProperty(o, name, { value, writable: false, configurable: false }); } catch (_) { try { delete o[name]; } catch (__) { /* best effort */ } }
    }
  }
  try { Object.defineProperty(self, name, { value, writable: false, configurable: false }); } catch (_) { /* best effort */ }
};

// network
['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts'].forEach((n) => strip(n, stub(n)));
// timers
['setTimeout', 'setInterval', 'queueMicrotask', 'requestAnimationFrame'].forEach((n) => strip(n, stub(n)));
// messaging
['postMessage', 'addEventListener', 'removeEventListener', 'BroadcastChannel', 'MessageChannel', 'close'].forEach((n) => strip(n, stub(n)));
strip('onmessage', null);
// dynamic eval (every route to the Function constructor)
strip('eval', stub('eval'));
strip('Function', stub('Function'));
for (const f of [function () {}, async function () {}, function* () {}, async function* () {}]) {
  try { Object.defineProperty(Object.getPrototypeOf(f), 'constructor', { value: stub('Function'), writable: false, configurable: false }); } catch (_) { /* best effort */ }
}
// freeze the shared built-ins so model code can't tamper with them
[Object, Array, JSON, Math, Object.prototype, Array.prototype, MakeFunction.prototype, String.prototype, Number.prototype].forEach((x) => Object.freeze(x));

const rt = createRuntime({
  makeFunction: MakeFunction,
  onModelCall: (text) => post({ type: 'modelCall', text }),
  onAction: (kind, v) => post({ type: 'action', kind, value: String(v) }),
});
listen('message', (e) => {
  const m = e.data;
  let r;
  try {
    r = m.type === 'load' ? rt.load(m.c, m.opts)
      : m.type === 'invoke' ? rt.invoke(m.id, m.args)
      : m.type === 'composites' ? rt.defineComposites(m.sources)
      : rt.reset();
  } catch (err) { r = { ops: [], error: String(err && err.message) }; }
  try { post({ type: 'result', seq: m.seq, ops: r.ops, error: r.error, state: rt.state() }); }
  catch (err) { post({ type: 'result', seq: m.seq, ops: [], error: 'Could not send ops: ' + err.message, state: {} }); }
});
