/*
 * One assistant reply on screen. As the model's text streams in, each update
 * is recompiled, sent to the reply's own locked-down worker (the whole program
 * only when its structure changed, otherwise just the text), and the ops that
 * come back are drawn with Bytes components. The reply stays interactive after
 * streaming ends, with no further model calls.
 *
 * Every step is also recorded as a frame (what the model had written, what the
 * compiler made of it, what crossed to the worker, which ops came back), so the
 * pipeline sidebars can show it live and scrub back through it afterwards.
 */
import { compileDIL } from '../dil/compile.js';
import { createHost } from '../dil/host.js';
import { createRenderer } from '../renderer/renderer.jsx';
import { compileComposites } from '../catalog/composites/index.js';

const COMPOSITES = compileComposites();

// appData: extra app data merged into every program load (the constructor passes its dataset as `data`);
//   a function is called at each load, so the data can follow what the program reads.
// animate: override when the generation reveal plays (default: live, never in a replay).
// reveal: pin the reveal style (e.g. 'ghost'); by default it follows the chat's style tabs.
// flash: () => true to light up the parts an update changed (the voice page, when the model edits it).
export function createLiveMessage(container, { onUserTurn, appData: extraAppData = null, animate = null, reveal = null, flash = null }) {
  let alive = true;
  let sent = {};
  let latest = '';
  let frame = 0;
  let replaying = null; // frame index being replayed, or null when live
  const started = performance.now();
  const frames = [];
  const listeners = new Set();
  let version = 0;
  const notify = () => { version++; listeners.forEach((l) => l()); };

  const host = createHost(true, {
    onWorkerMessage(m) {
      record({ kind: 'worker', note: m.type === 'modelCall' ? `asked the model: "${m.text}"` : `${m.type}${m.kind ? ' ' + m.kind : ''}` });
      if (m.type === 'modelCall') onUserTurn(m.text);
      else if (m.type === 'action' && m.kind === 'copy') navigator.clipboard?.writeText(m.value).catch(() => {});
    },
    onWorkerError: (e) => record({ kind: 'worker', note: `error: ${e}` }),
  }, COMPOSITES.code);

  function record(f) {
    const last = frames[frames.length - 1];
    frames.push({ at: Math.round(performance.now() - started), text: last?.text ?? '', compiled: last?.compiled, state: last?.state ?? {}, ops: [], ...f });
    notify();
    return frames.length - 1;
  }

  // f: the frame to attach the worker's answer to (none while replaying)
  let lastRun = Promise.resolve(); // the worker answers in order, so this is the newest drawing
  const run = (call, f) => (lastRun = call(host).then((res) => {
    if (!alive) return;
    if (res.restarted) { renderer.clear(); sent = {}; push(latest); return; } // watchdog replaced a hung worker
    renderer.apply(res.ops);
    if (f != null) { Object.assign(frames[f], { ops: res.ops, state: res.state ?? {}, error: res.error, nodes: renderer.count() }); notify(); }
  }));
  const renderer = createRenderer(container, (fnId, args) => {
    const f = replaying == null ? record({ kind: 'event', note: `fn#${fnId}(${args.map((a) => JSON.stringify(a)).join(', ')})`, sent: 'invoke' }) : null;
    run((h) => h.invoke(fnId, args), f);
  }, { flash: flash ?? (() => false), animate: animate ?? (() => replaying == null), reveal }); // the generation reveal plays live, never in a replay

  // The answer has ended: once the worker has drawn the last of it, reveal any block still waiting.
  // A page that is written again later (resume()) settles once per round.
  let round = 0;
  function settleWhenDrawn() {
    const mine = round;
    lastRun.finally(() => { if (alive && mine === round) renderer.settle(); });
  }

  function push(text, rec = true) {
    const c = compileDIL(text);
    const cj = JSON.stringify(c.constants);
    if (sent.code === c.code && sent.cj === cj) return; // inside an unfinished tag: nothing to send
    const msg = sent.code === c.code ? { constants: c.constants } : { code: c.code, constants: c.constants, appData: extraAppData ? { ...c.appData, ...(typeof extraAppData === 'function' ? extraAppData() : extraAppData) } : c.appData };
    sent = { code: c.code, cj };
    const f = rec ? record({ kind: 'stream', text, compiled: c, sent: msg.code ? 'program' : 'text only', bytes: JSON.stringify(msg).length }) : null;
    run((h) => h.load(msg, { stableKeys: true }), f);
  }

  // Redraw from scratch at one point of the stream (or at the end).
  function redraw(text) {
    renderer.clear();
    sent = {};
    host.reset().then(() => { if (alive) push(text, false); });
  }

  return {
    // called for every streamed chunk; recompiles at most once per frame
    update(text) {
      latest = text;
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; push(latest); });
    },
    flush() {
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      push(latest);
      settleWhenDrawn();
    },
    // The finished page is about to be written again: what's new from here on builds in. End with flush().
    resume() {
      round++;
      renderer.resume();
    },
    frames,
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
    get replaying() { return replaying; },
    get version() { return version; },
    // Show the answer as it was at frame i; null returns to the finished answer.
    replay(i) {
      if (i === replaying) return;
      replaying = i;
      redraw(i == null ? latest : frames[i].text);
      notify();
    },
    dispose() {
      alive = false;
      if (frame) cancelAnimationFrame(frame);
      host.dispose();
      queueMicrotask(() => renderer.destroy()); // never unmount a React root mid-render
    },
  };
}
