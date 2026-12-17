/*
 * "Whole chat" mode (the corner toggle): the chat's own parts play the selected reveal style as they
 * appear, the same intros the answers use. The header, greeting, composer and suggestions on load;
 * each new message, step line and action row as it arrives. Off ("components"): they just appear.
 *
 *   <Reveal delay={120}>…</Reveal>          a part with a shape (a card, a bubble, a button row)
 *   <Reveal text>…</Reveal>                 text (a heading, a line): the text form of each style
 *   replay                                  also replays when the mode is switched on (the visible chrome)
 * Every part replays when the style is switched (whole chat mode), so the new style shows at once
 * (styleReplay={false}: not the style tabs themselves, which are being clicked).
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { cn } from '@bytes/src/lib/utils';
import { cascadeDelay, getRevealScope, playReveal } from '../renderer/reveal.js';

export function Reveal({ children, className, delay = 0, text = false, replay = false, styleReplay = true }) {
  const inner = useRef(null);
  const layer = useRef(null);
  const run = useRef(null);

  const start = (at = delay) => {
    if (getRevealScope() !== 'everything' || !inner.current || !layer.current) return;
    // the part itself when it's a single element (its own shape and corners), else the wrapper
    const el = inner.current.children.length === 1 ? inner.current.firstElementChild : inner.current;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    run.current?.cancel();
    const slow = Number(new URLSearchParams(location.search).get('slow')) || 1;
    run.current = playReveal(el, { layer: layer.current, delay: at === 'cascade' ? cascadeDelay(el) : at, text, slow });
  };

  // before the first paint, so the part never shows before its intro
  useLayoutEffect(() => { start(); return () => run.current?.cancel(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // switching the mode on replays the visible chrome; switching style replays every part (whole chat only)
    const onScope = (e) => { if (replay && e.detail === 'everything') start(); };
    const onStyle = () => { if (styleReplay) start('cascade'); };
    window.addEventListener('genui-reveal-scope', onScope);
    window.addEventListener('genui-reveal-style', onStyle);
    return () => { window.removeEventListener('genui-reveal-scope', onScope); window.removeEventListener('genui-reveal-style', onStyle); };
  }, [replay, styleReplay]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={cn('relative', className)}>
      <div ref={layer} className="lk-build-layer" aria-hidden="true" />
      <div ref={inner}>{children}</div>
    </div>
  );
}
