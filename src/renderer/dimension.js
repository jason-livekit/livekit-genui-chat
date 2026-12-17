/*
 * Dimension: a component is sketched in like a hardware dimension drawing, then becomes real.
 *
 * Drawn in thin strokes, never dots, from a measurement of the finished piece (so it matches it):
 *   construction  extension lines along the edges, past the corners, and dash-dot centre lines
 *   outline       the piece's outline, with its real corner radius, from the top centre both ways
 *   dimensions    width above and height beside it (extension lines, arrowheads, the value
 *                 counting up to its real size in px), and an R callout for its corner radius
 *   parts         each box and control outlined in its own shape, text lines as thin centre lines,
 *                 icons as a circle with a cross
 *   hatch         45° section hatching sweeps across it, then fades
 *   reveal        the real piece comes in top to bottom behind a scan line as the drawing is wiped
 *
 * Our own runtime, in the spirit of transitions.dev's generation (its phase order and pacing);
 * the look comes from engineering drawings (Apple's device dimension sheets were the reference).
 *
 *   const run = dimension(element, { layer, duration: 2000, delay: 0, blueprint: false });
 *   blueprint: the same drawing in the accent blue (the Blueprint style).
 *   text: a heading or paragraph, which has no box of its own: baselines and a centre line per line of
 *         text, and its width, instead of an outline, parts and hatching.
 *   await run.finished;   run.cancel();
 */
import { findPieces, lineRects } from './build-in.js';

const NS = 'http://www.w3.org/2000/svg';
const M = 44; // room around the piece for the annotations
const DIM = 22; // how far the dimension lines sit outside the piece
const MAX_PARTS = 30;
const DRAW = 'cubic-bezier(0.16, 1, 0.3, 1)';
const REVEAL = 'cubic-bezier(0.22, 1, 0.36, 1)';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const svg = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.appendChild(e);
  return e;
};
// a rounded rectangle as one path, from the top centre clockwise (or anticlockwise), back to it
function roundRect(x, y, w, h, r, dir = 1) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  const cx = x + w / 2, sweep = dir > 0 ? 1 : 0;
  const L = dir > 0 ? x + w : x, Lr = dir > 0 ? x + w - r : x + r;
  // one half: top centre → (right or left) side → bottom centre
  return `M ${cx} ${y} H ${Lr} A ${r} ${r} 0 0 ${sweep} ${L} ${y + r} V ${y + h - r} A ${r} ${r} 0 0 ${sweep} ${Lr} ${y + h} H ${cx}`;
}
const fullRect = (x, y, w, h, r) => {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  return `M ${x + r} ${y} H ${x + w - r} A ${r} ${r} 0 0 1 ${x + w} ${y + r} V ${y + h - r} A ${r} ${r} 0 0 1 ${x + w - r} ${y + h} H ${x + r} A ${r} ${r} 0 0 1 ${x} ${y + h - r} V ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} Z`;
};

export function dimension(el, { layer, duration = 2000, delay = 0, blueprint = false, text = false } = {}) {
  let resolve, stopped = false, wrap = null, scan = null;
  const timers = [], anims = [], frames = new Set();
  const finished = new Promise((r) => (resolve = r));
  const prev = el.__dimOpacity ?? '';
  const finish = () => {
    if (stopped) return;
    stopped = true;
    timers.forEach(clearTimeout);
    frames.forEach(cancelAnimationFrame);
    anims.forEach((a) => a.cancel());
    wrap?.remove();
    scan?.remove();
    el.style.opacity = prev;
    resolve(el);
  };
  const at = (ms, fn) => timers.push(setTimeout(() => { if (!stopped) fn(); }, ms));
  const play = (node, keyframes, opts) => { const a = node.animate(keyframes, { fill: 'both', ...opts }); anims.push(a); return a; };

  el.style.opacity = '0';
  if (reduced()) {
    at(delay, () => { el.style.opacity = prev; play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'none' }); at(220, finish); });
    return { finished, cancel: finish, element: el };
  }

  at(delay, () => requestAnimationFrame(() => {
    if (stopped || !el.isConnected || !layer?.isConnected) return finish();
    const D = Math.max(1200, duration);
    const T = (f) => f * D;
    const o = layer.getBoundingClientRect(), r = el.getBoundingClientRect();
    const w = r.width, h = r.height;
    if (w < 2 || h < 2) return finish();
    const cs = getComputedStyle(el);
    const rad = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, w / 2, h / 2);

    // the drawing sits over the piece, with room around it, in the answer's own layer (it scrolls with it)
    wrap = document.createElement('div');
    wrap.className = blueprint ? 'lk-dim is-blueprint' : 'lk-dim';
    Object.assign(wrap.style, { left: `${r.left - o.left - M}px`, top: `${r.top - o.top - M}px`, width: `${w + 2 * M}px`, height: `${h + 2 * M}px` });
    const root = svg('svg', { width: w + 2 * M, height: h + 2 * M, viewBox: `0 0 ${w + 2 * M} ${h + 2 * M}`, 'aria-hidden': 'true' }, wrap);
    const g = svg('g', { transform: `translate(${M} ${M})` }, root);
    layer.appendChild(wrap);

    const annotations = svg('g', {}, g); // construction and dimensions: faded before the reveal, so only the sketch is wiped
    // a stroke drawn along its length
    const stroke = (d, cls, start, dur, parent = g) => {
      const p = svg('path', { d, class: cls }, parent);
      const L = p.getTotalLength();
      p.style.strokeDasharray = `${L} ${L}`;
      play(p, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: dur, delay: start, easing: DRAW });
      return p;
    };
    const fadeIn = (node, start, dur = 180) => play(node, [{ opacity: 0 }, { opacity: 1 }], { duration: dur, delay: start, easing: 'ease-out' });
    const label = (x, y, value, start, dur, { rotate = 0, anchor = 'middle', suffix = '' } = {}) => {
      const t = svg('text', { x, y, class: 'lk-dim-label', 'text-anchor': anchor, transform: rotate ? `rotate(${rotate} ${x} ${y})` : '' }, annotations);
      t.textContent = '';
      fadeIn(t, start, 120);
      const t0 = performance.now() + start;
      const tick = (now) => {
        const p = Math.min(1, Math.max(0, (now - t0) / dur));
        t.textContent = typeof value === 'number' ? `${(value * (1 - Math.pow(1 - p, 3))).toFixed(2)}${suffix}` : value;
        if (p < 1 && !stopped) { const id = requestAnimationFrame(tick); frames.add(id); }
      };
      frames.add(requestAnimationFrame(tick));
      return t;
    };
    const arrow = (x, y, dir, start) => {
      // a small filled arrowhead pointing along dir: 'l' | 'r' | 'u' | 'd'
      const s = 5, k = 2.2;
      const d = dir === 'l' ? `M ${x} ${y} L ${x + s} ${y - k} L ${x + s} ${y + k} Z`
        : dir === 'r' ? `M ${x} ${y} L ${x - s} ${y - k} L ${x - s} ${y + k} Z`
        : dir === 'u' ? `M ${x} ${y} L ${x - k} ${y + s} L ${x + k} ${y + s} Z`
        : `M ${x} ${y} L ${x - k} ${y - s} L ${x + k} ${y - s} Z`;
      fadeIn(svg('path', { d, class: 'lk-dim-arrow' }, annotations), start, 140);
    };
    const note = (d, cls, start, dur) => stroke(d, cls, start, dur, annotations);

    // Text: baselines running past the text, a centre line through each line of it, and its width.
    if (text) {
      const lines = [el, ...el.querySelectorAll('*')].flatMap(lineRects).sort((a, b) => a.top - b.top || a.left - b.left);
      const rows = [];
      for (const lr of lines) { const row = rows.find((q) => Math.abs(q.top - lr.top) < 2); if (row) { row.left = Math.min(row.left, lr.left); row.right = Math.max(row.right, lr.right); } else rows.push({ top: lr.top, bottom: lr.bottom, left: lr.left, right: lr.right }); }
      rows.forEach((row, i) => {
        const base = row.bottom - r.top - (row.bottom - row.top) * 0.22, mid = row.top - r.top + (row.bottom - row.top) / 2;
        note(`M -10 ${base} H ${w + 10}`, 'lk-dim-thin', T(0.04 + i * 0.05), T(0.22));
        stroke(`M ${row.left - r.left} ${mid} H ${row.right - r.left}`, 'lk-dim-text', T(0.18 + i * 0.06), T(0.3));
      });
      if (w >= 80) {
        note(`M 0 -2 V ${-DIM + 6}`, 'lk-dim-thin', T(0.12), T(0.1));
        note(`M ${w} -2 V ${-DIM + 6}`, 'lk-dim-thin', T(0.12), T(0.1));
        note(`M 0 ${-DIM + 10} H ${w}`, 'lk-dim-thin', T(0.16), T(0.18));
        arrow(0, -DIM + 10, 'l', T(0.3)); arrow(w, -DIM + 10, 'r', T(0.3));
        label(w / 2, -DIM + 6, Math.round(w * 100) / 100, T(0.16), T(0.2));
      }
    }

    // 1. construction: edge lines running past the corners, dash-dot centre lines
    if (!text) {
      const ext = 14;
      [[`M ${-ext} 0 H ${w + ext}`, 0.0], [`M ${w} ${-ext} V ${h + ext}`, 0.03], [`M ${w + ext} ${h} H ${-ext}`, 0.06], [`M 0 ${h + ext} V ${-ext}`, 0.09]]
        .forEach(([d, f]) => note(d, 'lk-dim-thin', T(f), T(0.18)));
      const centre = [svg('path', { d: `M -10 ${h / 2} H ${w + 10}`, class: 'lk-dim-center' }, annotations), svg('path', { d: `M ${w / 2} -10 V ${h + 10}`, class: 'lk-dim-center' }, annotations)];
      centre.forEach((c, i) => fadeIn(c, T(0.06 + i * 0.03), T(0.16)));

      // 2. the outline, from the top centre both ways
      stroke(roundRect(0, 0, w, h, rad, 1), 'lk-dim-outline', T(0.08), T(0.3));
      stroke(roundRect(0, 0, w, h, rad, -1), 'lk-dim-outline', T(0.08), T(0.3));

      // 3. dimensions: width above, height beside, corner radius. Small pieces (a badge, a button) keep
      // just their outline and hatch; a row of pieces gets its height dimensioned once, on the leftmost.
      const sizable = w >= 80 && h >= 32;
      const leftmost = r.left - o.left < 4;
      if (sizable) {
        note(`M 0 -4 V ${-DIM - 6}`, 'lk-dim-thin', T(0.2), T(0.1));
        note(`M ${w} -4 V ${-DIM - 6}`, 'lk-dim-thin', T(0.2), T(0.1));
        note(`M 0 ${-DIM} H ${w}`, 'lk-dim-thin', T(0.24), T(0.18));
        arrow(0, -DIM, 'l', T(0.36)); arrow(w, -DIM, 'r', T(0.36));
        label(w / 2, -DIM - 4, Math.round(w * 100) / 100, T(0.24), T(0.2));
      }
      if (sizable && h >= 48 && leftmost) {
        note(`M -4 0 H ${-DIM - 6}`, 'lk-dim-thin', T(0.24), T(0.1));
        note(`M -4 ${h} H ${-DIM - 6}`, 'lk-dim-thin', T(0.24), T(0.1));
        note(`M ${-DIM} 0 V ${h}`, 'lk-dim-thin', T(0.28), T(0.18));
        arrow(-DIM, 0, 'u', T(0.4)); arrow(-DIM, h, 'd', T(0.4));
        label(-DIM - 4, h / 2, Math.round(h * 100) / 100, T(0.28), T(0.2), { rotate: -90 });
      }
      if (sizable && rad >= 2) {
        const a = Math.PI / 4, px = w - rad + rad * Math.cos(a), py = rad - rad * Math.sin(a);
        note(`M ${px} ${py} L ${w + 14} ${-14} H ${w + 26}`, 'lk-dim-thin', T(0.34), T(0.14));
        label(w + 28, -11, `R${Math.round(rad * 100) / 100}`, T(0.44), 1, { anchor: 'start' });
      }

      // 4. the parts, in reading order: boxes in their own shape, text as centre lines, icons as a circle
      const pieces = findPieces(el).slice(0, MAX_PARTS);
      pieces.forEach((p, i) => {
        const t = pieces.length > 1 ? i / (pieces.length - 1) : 0;
        const start = T(0.3 + 0.36 * (1 - Math.pow(1 - t, 1.5)));
        const b = p.el.getBoundingClientRect();
        const x = b.left - r.left, y = b.top - r.top;
        if (p.kind === 'icon') {
          const cx = x + b.width / 2, cy = y + b.height / 2, cr = Math.max(3, Math.min(b.width, b.height) / 2);
          stroke(`M ${cx} ${cy - cr} A ${cr} ${cr} 0 1 1 ${cx - 0.01} ${cy - cr}`, 'lk-dim-part', start, 260);
          note(`M ${cx - cr - 4} ${cy} H ${cx + cr + 4} M ${cx} ${cy - cr - 4} V ${cy + cr + 4}`, 'lk-dim-thin', start + 80, 200);
        } else if (p.kind === 'text' && !p.el.matches('button, input, textarea, select')) {
          lineRects(p.el).forEach((lr, j) => {
            const ly = lr.top - r.top + lr.height / 2;
            stroke(`M ${lr.left - r.left} ${ly} H ${lr.right - r.left}`, 'lk-dim-text', start + j * 40, 240);
          });
        } else {
          stroke(fullRect(x, y, b.width, b.height, parseFloat(p.cs.borderTopLeftRadius) || 0), 'lk-dim-part', start, 300);
        }
      });

      // 5. the hatch pass: 45° section lines sweep across the piece, in its shape, then fade
      const hatch = document.createElement('div');
      hatch.className = 'lk-dim-hatch';
      Object.assign(hatch.style, { left: `${M}px`, top: `${M}px`, width: `${w}px`, height: `${h}px`, borderRadius: cs.borderRadius });
      wrap.appendChild(hatch);
      play(hatch, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], { duration: T(0.2), delay: T(0.46), easing: DRAW });
      play(hatch, [{ opacity: 1 }, { opacity: 0 }], { duration: T(0.18), delay: T(0.72), easing: 'ease-out', fill: 'forwards' });
    } // not text

    // 6. the reveal: annotations fade, the piece comes in behind a scan line as the sketch is wiped
    play(annotations, [{ opacity: 1 }, { opacity: 0 }], { duration: T(0.12), delay: T(0.68), easing: 'ease-out', fill: 'forwards' });
    scan = document.createElement('div');
    scan.className = blueprint ? 'lk-dim-scan is-blueprint' : 'lk-dim-scan';
    Object.assign(scan.style, { left: `${r.left - o.left - 8}px`, top: `${r.top - o.top}px`, width: `${w + 16}px`, opacity: 0 });
    layer.appendChild(scan);
    at(T(0.74), () => {
      el.style.opacity = prev;
      play(el, [{ clipPath: 'inset(0 0 100% 0)', filter: 'blur(2px)' }, { clipPath: 'inset(0 0 0% 0)', filter: 'blur(0)' }], { duration: T(0.3), easing: REVEAL, fill: 'none' });
      play(wrap, [{ clipPath: `inset(0 0 0 0)` }, { clipPath: `inset(${M + h}px 0 0 0)` }], { duration: T(0.3), easing: REVEAL, fill: 'forwards' });
      play(scan, [{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${h}px)`, opacity: 1 }, { transform: `translateY(${h}px)`, opacity: 0 }], { duration: T(0.32), easing: REVEAL, fill: 'forwards' });
    });
    at(T(1.08), finish);
  }));

  return { finished, cancel: finish, element: el };
}
