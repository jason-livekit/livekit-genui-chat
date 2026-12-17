/*
 * The answer reveal: each piece of an answer plays its intro as it streams in.
 *
 * No stand-in, no waiting for the whole answer. DIL renders exactly as it always has; the only
 * thing added is the moment each component piece shows itself:
 *
 *   shimmer      ours (build-in.js): the piece's container, then each box, line of text and icon in
 *                it gets a patch of Bytes' dot matrix in its own shape and fades in under it.
 *   transitions  transitions.dev's generation, as is (vendor/transitions, unmodified): the dot field,
 *                guides, handles, size label, every part traced in flowing dots, then the scan-line reveal.
 *   dimension    ours (dimension.js): sketched in like a hardware dimension drawing (outline, extension
 *                and centre lines, dimensions, part outlines, a hatch pass), then the scan-line reveal.
 *   blueprint    the same drawing in the accent blue.
 *
 * Both draw from a measurement of the piece, so a piece plays the moment it's finished: DIL writes
 * in order, so a piece is finished as soon as anything after it has started (the renderer's open()).
 * Measured whole, the drawing matches the real piece: no short cards, no shifting.
 *
 * A piece is a component with a shape of its own (a card, a tile, a chart, a table) or a control of
 * any size (a button, tabs, a slider, a badge, a callout). While one is being written it stays out of
 * sight for those moments (no placeholder), then plays whole.
 * A container whose parts are bigger pieces (a card of stat tiles) doesn't wait: it shows its frame
 * as soon as its first such part is finished, and each part then plays in turn.
 * Text (headings, paragraphs) streams in as it's written, unless the whole chat animates ("everything",
 * the corner toggle): then each heading and paragraph is a piece too, and plays when it's finished.
 * Replays show answers as they are.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NodeView } from './components.jsx';
import { cascadeDelay, getReveal, getRevealScope, playReveal } from './reveal.js';

// Top-level blocks that are just text: they stream in as they're written (unless the whole chat animates).
const TEXT_BLOCKS = new Set(['title', 'text', 'separator', 'codeblock', 'badge', 'status', 'icon', 'kbd', 'link', 'bold', 'code']);
// Text inside a piece is drawn as part of the piece, never as a piece of its own.
const TEXT_NODES = new Set(['title', 'text', 'bold', 'code', 'link', 'kbd', 'icon', 'codeblock', 'separator']);
// Always pieces, whatever their own styling: charts, tables and images draw into their own box, and
// controls of every size get their own intro too (a button, tabs, a slider, a badge).
const ALWAYS = new Set([
  'lineChart', 'histogram', 'barChart', 'percentileChart', 'distribution', 'table', 'calendar', 'image',
  'button', 'tabs', 'toggle', 'toggleGroup', 'slider', 'switch', 'checkbox', 'radioGroup', 'select', 'input', 'textarea',
  'badge', 'status', 'progress', 'alert', 'avatar', 'item',
]);
const MIN = { w: 80, h: 40 }; // a container only shows its frame early if a part this big is ready to play on its own
// In "whole chat" mode text animates too: these are its pieces (inline bold, code and links stay part of their line).
const TEXT_PIECES = new Set(['title', 'text', 'codeblock']);
const STAGGER = 160; // ms between pieces that finish together
const MAX_QUEUE = 640; // never let a burst of finished pieces wait longer than this to start

function visibleBox(el) {
  if (el.matches('button, input, textarea, select, img, canvas, video, [role="switch"], [role="tablist"], [role="radiogroup"], [role="group"]')) return true;
  const cs = getComputedStyle(el);
  return (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none'
    || ['Top', 'Right', 'Bottom', 'Left'].some((s) => parseFloat(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== 'none');
}
const big = (el) => { const r = el.getBoundingClientRect(); return r.width >= MIN.w && r.height >= MIN.h; };
const fadeIn = (el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });

export function GenBlock({ node, ctx, gen }) {
  const inner = useRef(null);
  const layer = useRef(null);
  // decided once, when the block first appears: only blocks born during a live stream animate, and text
  // blocks only when the whole chat animates ("everything"); otherwise text streams in as it's written
  const [everything] = useState(() => getRevealScope() === 'everything');
  const textBlock = node.text != null || (TEXT_BLOCKS.has(node.type) && !everything);
  const [live, setLive] = useState(() => !textBlock && gen.animate());
  const style = useRef(gen.reveal ?? getReveal()); // the style switch replays pieces in the new one
  const st = useRef(null);
  // played: each piece that has had its intro (and whether it's text), so a style switch can replay it
  st.current ??= { held: new Map(), covered: new Set(), seen: new Set(), runs: new Set(), played: new Map(), byEl: new Map() };

  const typeOf = (el) => gen.typeOf(Number(el.dataset.nodeId));
  const isText = (el) => everything && TEXT_PIECES.has(typeOf(el));
  const isPiece = (el) => {
    const type = typeOf(el);
    if (ALWAYS.has(type) || isText(el)) return true;
    if (TEXT_NODES.has(type)) return false;
    return visibleBox(el);
  };
  const coveredBy = (el) => {
    for (let p = el.parentElement; p && p !== inner.current; p = p.parentElement) if (st.current.covered.has(p)) return true;
    return false;
  };

  // Play a finished piece's intro, measured at its real size.
  function play(el, delay = gen.nextDelay()) {
    const s = st.current;
    const r0 = el.getBoundingClientRect();
    if (r0.width < 2 || r0.height < 2) { el.style.opacity = ''; return; } // nothing to draw
    const slow = Number(new URLSearchParams(location.search).get('slow')) || 1; // ?slow=4: slow motion, for inspecting
    const text = isText(el);
    s.byEl.get(el)?.cancel();
    const run = playReveal(el, { style: style.current, layer: layer.current, delay, text, slow });
    s.runs.add(run);
    s.byEl.set(el, run);
    s.played.set(el, text);
    run.finished.then(() => { s.runs.delete(run); if (s.byEl.get(el) === run) s.byEl.delete(el); sync(); });
  }

  // The style switch: replay every piece that has had its intro, in the new style, top to bottom.
  // Text replays only when the whole chat animates; pieces still being written play in it when ready.
  useEffect(() => {
    const onStyle = (e) => {
      if (gen.reveal) return; // pinned by the caller
      style.current = e.detail;
      const all = getRevealScope() === 'everything';
      for (const [el, text] of st.current.played) {
        if (!el.isConnected || (text && !all)) continue;
        play(el, cascadeDelay(el));
      }
    };
    window.addEventListener('genui-reveal-style', onStyle);
    return () => window.removeEventListener('genui-reveal-style', onStyle);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Look at what's rendered now: start pieces that just finished, hold ones still being written.
  function sync() {
    const s = st.current, root = inner.current;
    if (!root || !live) return;
    const open = gen.open();
    const writing = (el) => open.has(Number(el.dataset.nodeId));
    const now = performance.now();

    for (const el of s.held.keys()) {
      if (!el.isConnected) { s.held.delete(el); s.covered.delete(el); continue; }
      if (!writing(el)) { s.held.delete(el); play(el); continue; }
      // a container of bigger pieces (a card of stat tiles): show its frame now, and its parts play as
      // they finish. Anything else waits until it's finished and plays whole.
      const hasFinishedPart = [...el.querySelectorAll('[data-node-id]')].some((d) => !writing(d) && isPiece(d) && !isText(d) && big(d));
      if (hasFinishedPart) {
        s.held.delete(el);
        s.covered.delete(el);
        el.style.opacity = '';
        fadeIn(el);
      }
    }
    for (const el of root.querySelectorAll('[data-node-id]')) {
      if (s.seen.has(el) || coveredBy(el)) continue;
      s.seen.add(el);
      if (!isPiece(el)) continue; // text and layout stream in as they are
      s.covered.add(el);
      if (writing(el)) { el.style.opacity = '0'; s.held.set(el, now); } // out of sight only while it's written
      else play(el);
    }

    if (gen.settled() && !s.held.size && !s.runs.size) setLive(false);
  }

  // A finished page opened for another round of writing (renderer.resume()): everything on screen now
  // has had its moment, so only what arrives from here on plays. Runs before the sync below.
  const round = gen.round?.() ?? 0;
  useLayoutEffect(() => {
    if (!round || textBlock || !gen.animate()) return;
    const s = st.current;
    for (const el of inner.current?.querySelectorAll('[data-node-id]') ?? []) s.seen.add(el);
    setLive(true);
  }, [round]); // eslint-disable-line react-hooks/exhaustive-deps

  // every render (each batch of streamed ops) is a chance to start something
  useLayoutEffect(() => { if (live) sync(); });
  useEffect(() => () => {
    const s = st.current;
    s.runs.forEach((r) => r.cancel());
    s.held.forEach((_, el) => { el.style.opacity = ''; });
  }, []);

  return (
    <div className="lk-gen-block relative">
      <div ref={layer} className="lk-build-layer" aria-hidden="true" />
      <div ref={inner} aria-busy={live || undefined}>
        <NodeView node={node} ctx={ctx} />
      </div>
    </div>
  );
}

// One per renderer: whether new blocks animate, which nodes are still being written, and the
// stagger between pieces that finish together.
// reveal: a style the caller pins for its blocks (the constructor's cards use 'ghost'); null follows the chat's tabs
export function createGenClock(animate, { open = () => new Set(), typeOf = () => null, settled = () => true, round = () => 0, reveal = null } = {}) {
  let next = 0;
  return {
    animate, open, typeOf, settled, round, reveal,
    nextDelay() {
      const now = performance.now();
      const start = Math.min(Math.max(now, next), now + MAX_QUEUE);
      next = start + STAGGER;
      return Math.round(start - now);
    },
  };
}

// The style controls live in reveal.js; re-exported here for older imports.
export { REVEALS, REVEAL_LABELS, getReveal, setReveal } from './reveal.js';
