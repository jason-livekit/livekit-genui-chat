import type { CSSProperties } from 'react';
import { rawColors } from '@repo/bytes-core/colors/raw-colors';

import { cn } from '../lib/utils';

// 8x8 grid of alternating 3px squares. Same positions for both themes — '0'
// picks the first color, '1' the second.
const PATTERN_GRID =
  '01011001' +
  '11100110' +
  '10101000' +
  '01101101' +
  '00010100' +
  '10010000' +
  '01010001' +
  '10100100';

function buildPatternDataUri(colorA: string, colorB: string) {
  const rects = [...PATTERN_GRID]
    .map((cell, i) => {
      const x = (i % 8) * 9;
      const y = Math.floor(i / 8) * 9;
      const fill = cell === '0' ? colorA : colorB;
      return `<rect x="${x}" y="${y}" width="3" height="3" fill="${fill}"/>`;
    })
    .join('');
  const svg = `<svg width="48" height="48" viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg"><g opacity="0.81">${rects}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const LIGHT_PATTERN = buildPatternDataUri(
  rawColors['gray-light'][300],
  rawColors['gray-light'][500],
);
const DARK_PATTERN = buildPatternDataUri(rawColors['gray-dark'][600], rawColors['gray-dark'][500]);

interface SpotlightImageProps {
  className?: string;
  children: React.ReactNode;
}

/**
 * Wraps `children` in a repeating background pattern, generated inline from
 * `@repo/bytes-core`'s raw color scale (no external asset files), that swaps
 * tone via `dark:`.
 */
export function SpotlightImage({ className, children }: SpotlightImageProps) {
  return (
    <div
      className={cn(
        'bg-bg1 relative bg-[image:var(--lk-spotlight-pattern-light)] bg-repeat p-4 md:p-8 dark:bg-[image:var(--lk-spotlight-pattern-dark)]',
        className,
      )}
      style={
        {
          '--lk-spotlight-pattern-light': LIGHT_PATTERN,
          '--lk-spotlight-pattern-dark': DARK_PATTERN,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
