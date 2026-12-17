import type { ChartDataset } from 'chart.js';

export type NormalizedSteppedMode = 'before' | 'after' | 'middle' | undefined;

/**
 * Chart.js's `stepped` dataset option: `true` is an alias for `'before'`; any falsy value means
 * straight-line interpolation. Shared by `pattern-fill-plugin` (tracing the fill boundary) and
 * `stepped-column-highlight-plugin` (computing the hovered column's x-extent).
 */
export function normalizeSteppedMode(
  stepped: ChartDataset<'line'>['stepped'],
): NormalizedSteppedMode {
  // `stepped` is scriptable in Chart.js's types; this codebase never sets it to a function, only a
  // static boolean/string, so a function value falls back to unstepped rather than being resolved.
  if (typeof stepped === 'function') {
    return undefined;
  }
  return stepped === true ? 'before' : stepped || undefined;
}

/**
 * The x-pixel span of the flat "step" a point occupies, given its neighbours and the dataset's
 * stepped mode. Shared by `stepped-column-highlight-plugin` (drawing the hover band) and
 * `pattern-fill-plugin` (brightening the dot-grid fill for the hovered column) so both agree on
 * exactly which pixels count as "this point's column."
 *
 * The first/last point's column additionally extends out to `chartArea`'s edge, independent of
 * stepped mode — `stepped-edge-extension-plugin` draws the roofline itself out to that same edge,
 * so the hover column must match it or hovering the first/last bucket would leave part of the
 * visible flat segment unhighlighted.
 */
export function getStepColumnBounds(
  cur: { x: number },
  prev: { x: number } | undefined,
  next: { x: number } | undefined,
  mode: NormalizedSteppedMode,
  chartArea: { left: number; right: number },
): { left: number; right: number } {
  let left: number;
  let right: number;
  if (mode === 'after') {
    // Flat spans from the previous point to this one.
    left = prev ? prev.x : chartArea.left;
    right = cur.x;
  } else if (mode === 'middle') {
    // Flat is centered on this point, stepping at the midpoints to each neighbour.
    left = prev ? (prev.x + cur.x) / 2 : chartArea.left;
    right = next ? (cur.x + next.x) / 2 : chartArea.right;
  } else {
    // 'before' (hold-then-step): the value spans from this point to the next.
    left = cur.x;
    right = next ? next.x : chartArea.right;
  }

  if (prev === undefined) {
    left = chartArea.left;
  }
  if (next === undefined) {
    right = chartArea.right;
  }

  return {
    left: Math.max(left, chartArea.left),
    right: Math.min(right, chartArea.right),
  };
}
