/*
 * LiveKit build-in: a component assembles itself from the outside in.
 *
 * Every piece of the real UI (the outer container, then each box, line of text, icon and
 * control in reading order) is first covered by a patch of Bytes' dot-matrix skeleton in its
 * own shape. The patch sweeps once, the real piece fades in under it, and the dots clear.
 * Pieces overlap in time, so the whole block builds up in one quick pass (about 1.1 × duration).
 *
 * This works on the real element, so it never shows a finished block and then swaps: a piece
 * is visible as soon as its own patch clears, even while its children are still on the way.
 * Children stay hidden on their own (opacity nests), so a container can be real while its
 * contents are still dots.
 *
 * Our own runtime, written for this app; the pacing (container first, parts in document order,
 * about 2.4 s in all) is the only thing taken from transitions.dev's generation animation.
 *
 *   const run = buildIn(element, { layer, duration: 2400, delay: 0 });
 *   await run.finished;   run.cancel();
 */
import { createSquareDotMaskUrl, TILE_SIZE } from '@bytes/src/lib/square-dot-pattern';

const MASK = createSquareDotMaskUrl();
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const MAX_PIECES = 40;

// Phases as fractions of `duration`.
const CONTAINER = { fill: 0, real: 0.18, clear: 0.26 };
const PARTS = { from: 0.24, to: 0.78 }; // when each piece's patch appears, spread in reading order
const PIECE_MS = { sweep: 520, real: 300, clear: 420, fadeIn: 140, realFor: 260, clearFor: 240 };

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── 1. find the pieces ───────────────────────────────────────────────────────────────────────
// A piece is something you'd see on its own: a box with a background or border, a control,
// an image or chart, an icon, or an element holding text. Plain layout wrappers aren't pieces.
export function isPiece(node, cs) {
  if (node.matches('button, input, textarea, select, img, canvas, video, [role="switch"], [role="tab"], [role="slider"], [role="radio"], [role="checkbox"]')) return 'box';
  if (node instanceof SVGSVGElement) return 'icon';
  const painted = (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none'
    || ['Top', 'Right', 'Bottom', 'Left'].some((s) => parseFloat(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== 'none');
  if (painted) return 'box';
  if ([...node.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) return 'text';
  return null;
}

export function lineRects(node) {
  const range = document.createRange();
  const rects = [];
  for (const c of node.childNodes) {
    if (c.nodeType !== 3 || !c.textContent.trim()) continue;
    range.selectNodeContents(c);
    for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1) rects.push(r);
  }
  return rects;
}

export function findPieces(root) {
  const pieces = [];
  const walk = (node, depth) => {
    for (const child of node.children) {
      if (child.closest('[data-build-skip]')) continue;
      const cs = getComputedStyle(child);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const kind = isPiece(child, cs);
      const r = child.getBoundingClientRect();
      if (kind && r.width > 2 && r.height > 2) pieces.push({ el: child, kind, depth, cs });
      if (kind !== 'icon' && !child.matches('canvas, img, video, input, textarea, select')) walk(child, depth + 1);
    }
  };
  walk(root, 0);
  // level by level, outside in: every top-level box, then their contents, then theirs.
  // (Array sort is stable, so each level keeps reading order.)
  pieces.sort((a, b) => a.depth - b.depth);
  if (pieces.length <= MAX_PIECES) return pieces;
  // too many: keep the biggest, still in reading order
  const area = (p) => { const r = p.el.getBoundingClientRect(); return r.width * r.height; };
  const keep = new Set([...pieces].sort((a, b) => area(b) - area(a)).slice(0, MAX_PIECES));
  return pieces.filter((p) => keep.has(p));
}

// ── 2. the dot patches ───────────────────────────────────────────────────────────────────────
// One patch per rectangle of a piece, in the piece's own shape. Every patch's dots line up
// with the layer's, so neighbouring patches read as one surface. Ghost: a plain light grey fill.
function patch(layer, origin, r, radius, sweepMs, ghost = false) {
  const d = document.createElement('div');
  d.className = ghost ? 'lk-build-fill is-ghost' : 'lk-build-fill dot-matrix-shimmer';
  const x = r.left - origin.left, y = r.top - origin.top;
  const off = `${-x % TILE_SIZE}px ${-y % TILE_SIZE}px`;
  Object.assign(d.style, {
    left: `${x}px`, top: `${y}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: radius, opacity: 0,
    ...(ghost ? {} : {
      maskImage: MASK, WebkitMaskImage: MASK, maskSize: `${TILE_SIZE}px ${TILE_SIZE}px`, WebkitMaskSize: `${TILE_SIZE}px ${TILE_SIZE}px`,
      maskPosition: off, WebkitMaskPosition: off,
    }),
  });
  d.style.setProperty('--lk-sweep', `${sweepMs}ms`); // already scaled by the caller
  layer.appendChild(d);
  return d;
}

// Text gets a skeleton bar per line, the height of the letters rather than the line box.
function shapesFor(p) {
  if (p.kind === 'text' && !p.el.matches('button, input, textarea, select')) {
    const lines = lineRects(p.el);
    if (lines.length) return lines.map((r) => {
      const h = Math.max(6, r.height * 0.62);
      return { rect: new DOMRect(r.left, r.top + (r.height - h) / 2, r.width, h), radius: '2px' };
    });
  }
  return [{ rect: p.el.getBoundingClientRect(), radius: p.kind === 'icon' ? '3px' : p.cs.borderRadius }];
}

// ── 3. run ──────────────────────────────────────────────────────────────────────────────────
// `root` is the component to build (default: the first child of `el`, our wrapper); it can be `el` itself.
// ghost: each piece fades in as a plain light grey fill instead of the dot matrix (the Ghost style).
export function buildIn(el, { layer, root: rootEl = null, duration = 2400, delay = 0, slow = 1, ghost = false } = {}) {
  let resolve, stopped = false;
  const timers = [], anims = [], patches = [], hidden = [];
  const finished = new Promise((r) => (resolve = r));
  const finish = () => {
    if (stopped) return;
    stopped = true;
    timers.forEach(clearTimeout);
    anims.forEach((a) => a.cancel());
    patches.forEach((p) => p.remove());
    hidden.forEach(({ node, prev }) => { node.style.opacity = prev; });
    el.style.opacity = el.__lkBuildOpacity ?? '';
    resolve(el);
  };
  // slow > 1 stretches every time (the reveal bench's slow motion, for inspecting it)
  const at = (ms, fn) => timers.push(setTimeout(() => { if (!stopped) fn(); }, ms * slow));
  const ms = (n) => n * slow;

  el.style.opacity = '0';
  if (reducedMotion()) {
    at(delay, () => { anims.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })); el.style.opacity = ''; });
    at(delay + 220, finish);
    return { finished, cancel: finish, element: el };
  }

  at(delay, () => requestAnimationFrame(() => {
    if (stopped) return;
    const root = rootEl ?? el.firstElementChild ?? el; // the component itself, inside our wrapper
    const origin = layer.getBoundingClientRect();
    const rootCs = getComputedStyle(root);
    const pieces = findPieces(root);

    // everything starts hidden: the container, and each piece on its own
    el.style.opacity = '';
    for (const p of pieces) { hidden.push({ node: p.el, prev: p.el.style.opacity }); p.el.style.opacity = '0'; }
    hidden.push({ node: root, prev: root === el ? '' : root.style.opacity });
    root.style.opacity = '0';

    const play = (node, shapes, startMs, sweepMs) => {
      const made = shapes.map((s) => patch(layer, origin, s.rect, s.radius, ms(sweepMs), ghost));
      patches.push(...made);
      at(startMs, () => {
        for (const d of made) {
          if (!ghost) d.classList.add('is-sweeping');
          anims.push(d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms(PIECE_MS.fadeIn), easing: 'ease-out', fill: 'forwards' }));
        }
      });
      at(startMs + Math.min(PIECE_MS.real, sweepMs * 0.6), () => {
        node.style.opacity = '';
        anims.push(node.animate([{ opacity: 0, filter: 'blur(2px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: ms(PIECE_MS.realFor), easing: EASE_OUT }));
      });
      at(startMs + Math.min(PIECE_MS.clear, sweepMs * 0.8), () => {
        for (const d of made) anims.push(d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms(PIECE_MS.clearFor), easing: EASE_OUT, fill: 'forwards' }));
      });
    };

    // the container: one patch the shape of the whole component. An invisible layout wrapper has no
    // shape of its own, so it gets none (a square patch over rounded cards); its parts bring their own.
    const D = Math.max(800, duration);
    const rootKind = isPiece(root, rootCs);
    const framed = rootKind === 'box';
    if (framed) play(root, [{ rect: root.getBoundingClientRect(), radius: rootCs.borderRadius }], CONTAINER.fill * D, (CONTAINER.clear - CONTAINER.fill) * D + 200);
    else if (rootKind === 'text') pieces.unshift({ el: root, kind: 'text', depth: -1, cs: rootCs }); // a heading or paragraph: its own lines
    else root.style.opacity = '';
    const from = framed ? PARTS.from : 0.02; // no container to build first: its parts start straight away

    // then every piece, in reading order, starting a little faster and settling at the end
    pieces.forEach((p, i) => {
      const t = pieces.length > 1 ? i / (pieces.length - 1) : 0;
      const eased = 1 - Math.pow(1 - t, 1.6);
      play(p.el, shapesFor(p), (from + (PARTS.to - from) * eased) * D, PIECE_MS.sweep);
    });

    at(PARTS.to * D + PIECE_MS.clear + PIECE_MS.clearFor + 40, finish);
  }));

  return { finished, cancel: finish, element: el };
}
