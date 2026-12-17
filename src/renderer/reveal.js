/*
 * The reveal styles, one call for all of them: playReveal(element, …) plays the chosen style's intro
 * on one element, measured at its real size, and resolves when the real element is fully in.
 * Used for answer pieces (generation.jsx) and, in "whole chat" mode, for the chat itself (Reveal.jsx).
 *
 *   transitions  transitions.dev, as is (vendor/transitions): the ui generation for components, its
 *                text variants for text (headlines traced glyph by glyph, smaller text dotted through)
 *   shimmer      ours (build-in.js): Bytes' dot matrix, piece by piece
 *   dimension    ours (dimension.js): a hardware dimension drawing
 *   blueprint    the same drawing in the accent blue
 *   ghost        ours (build-in.js, plain): each part fades in, one at a time, as a light grey fill
 */
import { generate } from '../../vendor/transitions/ui-generation.js';
import '../../vendor/transitions/ui-generation.css';
import '../../vendor/transitions/text-image-generation.css';
import { buildIn } from './build-in.js';
import { dimension } from './dimension.js';

export const REVEALS = ['transitions', 'shimmer', 'dimension', 'blueprint', 'ghost'];
export const REVEAL_LABELS = { transitions: 'transitions.dev', shimmer: 'Shimmer', dimension: 'Dimension', blueprint: 'Blueprint', ghost: 'Ghost' };
const DURATION = { shimmer: 1800, transitions: 2000, dimension: 1300, blueprint: 1300, ghost: 1600 };
const TEXT_DURATION = { shimmer: 1100, transitions: 2000, dimension: 900, blueprint: 900, ghost: 1000 }; // text reads faster

const remember = (key, all, fallback) => ({
  get() { try { const v = localStorage.getItem(key); return all.includes(v) ? v : fallback; } catch { return fallback; } },
  set(v) { try { localStorage.setItem(key, v); } catch { /* not remembered */ } },
});
// Which style plays: always Ghost here. (The other styles stay in the code; to compare them
// again, return style.get() and add a switcher back.)
const style = remember('genui-reveal', REVEALS, 'ghost');
export const getReveal = () => 'ghost';
// Switching style replays what animates (see generation.jsx and Reveal.jsx), so the new style shows at once.
export function setReveal(v) {
  style.set(v);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('genui-reveal-style', { detail: v }));
}
// A replay sweeps top to bottom: each element starts by where it sits in the window.
export function cascadeDelay(el) {
  const top = el.getBoundingClientRect().top;
  return Math.round(Math.max(0, Math.min(1, top / (innerHeight || 1))) * 600);
}
// How much of the chat it covers: 'components' (the generated UI) or 'everything' (text and the chat itself).
export const SCOPES = ['components', 'everything'];
// Always the generated UI only here.
const scope = remember('genui-reveal-scope', SCOPES, 'components');
export const getRevealScope = () => 'components';
export function setRevealScope(v) {
  scope.set(v);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('genui-reveal-scope', { detail: v }));
}

/*
 * el      the element to bring in (it is hidden until its reveal)
 * layer   an absolutely positioned box over it that scrolls with it; the drawings go in there
 * text    true for text (a heading, a paragraph): the text forms of each style
 */
export function playReveal(el, { style: s = getReveal(), layer, delay = 0, text = false, slow = 1 } = {}) {
  let raf = 0;
  let run;
  if (s === 'dimension' || s === 'blueprint') {
    el.__dimOpacity = '';
    run = dimension(el, { layer, duration: (text ? TEXT_DURATION : DURATION)[s] * slow, delay, blueprint: s === 'blueprint', text });
  } else if (s === 'shimmer' || s === 'ghost') {
    el.__lkBuildOpacity = '';
    run = buildIn(el, { layer, root: el, duration: (text ? TEXT_DURATION : DURATION)[s], delay, slow, ghost: s === 'ghost' });
  } else if (text) {
    // transitions.dev's own text variants: headlines (32px and up) glyph by glyph, smaller text dotted through
    el.__tTigOpacity = '';
    run = generate(el, { variant: 'auto', duration: TEXT_DURATION.transitions * slow, delay, parent: layer });
  } else {
    el.__tGenOpacity = ''; // what the runtime restores after its reveal (it is hidden until then)
    run = generate(el, { mode: 'skeleton', duration: DURATION.transitions * slow, delay, maxParts: 30 });
    // The runtime puts its drawing on the page, but the chat scrolls in its own column (and auto-scrolls
    // as answers grow): the drawing would lag a frame behind each scroll. Move it into the layer, so it
    // scrolls with the element, and keep it on the element (positions relative to the layer).
    const pin = () => {
      const overlay = el.__tGenLayer;
      if (overlay?.isConnected && layer) {
        if (overlay.parentElement !== layer) layer.appendChild(overlay);
        const r = el.getBoundingClientRect(), o = layer.getBoundingClientRect();
        overlay.style.left = `${r.left - o.left}px`;
        overlay.style.top = `${r.top - o.top}px`;
      }
      raf = requestAnimationFrame(pin);
    };
    raf = requestAnimationFrame(pin);
  }
  const finished = run.finished.then(() => cancelAnimationFrame(raf));
  return { finished, cancel: () => { cancelAnimationFrame(raf); run.cancel(); } };
}
