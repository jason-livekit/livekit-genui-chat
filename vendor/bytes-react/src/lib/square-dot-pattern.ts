/**
 * Canonical square-dot geometry, shared across every surface that renders the
 * dot-matrix motif: the Canvas 2D pattern (histogram, pie/distribution charts),
 * the SVG `<pattern>` (chart fills, marketing backgrounds), and the CSS
 * `mask-image` used by the loading skeleton.
 */

export const DOT_SIZE = 1;
export const TILE_SIZE = 3;

/**
 * Dots render at full opacity in light mode — the lighter backgrounds there don't need the dots
 * dimmed to read as a texture rather than a solid fill the way dark mode's do.
 */
export const DOT_OPACITY = { light: 1, dark: 0.55 } as const;
export const DOT_OPACITY_HOVER = { light: 1, dark: 0.75 } as const;

/**
 * Builds a repeating CSS `mask-image` URL for the dot-matrix motif. The mask
 * carves out one `DOT_SIZE` square per `TILE_SIZE` tile; color and animation are
 * supplied by whatever the mask is applied to (e.g. the skeleton shimmer).
 */
export function createSquareDotMaskUrl(): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${TILE_SIZE}' height='${TILE_SIZE}'><rect width='${DOT_SIZE}' height='${DOT_SIZE}' fill='black'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const patternCache = new Map<string, CanvasPattern | string>();

export function createSquareDotPattern(
  color: string,
  theme: 'light' | 'dark',
  isHovered = false,
): CanvasPattern | string {
  const opacity = (isHovered ? DOT_OPACITY_HOVER : DOT_OPACITY)[theme];
  const cacheKey = `${color}@${opacity}`;
  const cached = patternCache.get(cacheKey);

  if (cached !== undefined) return cached;

  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = TILE_SIZE;
  tileCanvas.height = TILE_SIZE;

  const tileCtx = tileCanvas.getContext('2d');

  if (tileCtx) {
    tileCtx.globalAlpha = opacity;
    tileCtx.fillStyle = color;
    tileCtx.fillRect(0, 0, DOT_SIZE, DOT_SIZE);

    const pattern = tileCtx.createPattern(tileCanvas, 'repeat');

    if (pattern) {
      patternCache.set(cacheKey, pattern);
      return pattern;
    }
  }

  console.warn('Failed to create canvas pattern.');
  patternCache.set(cacheKey, 'transparent');
  return 'transparent';
}
