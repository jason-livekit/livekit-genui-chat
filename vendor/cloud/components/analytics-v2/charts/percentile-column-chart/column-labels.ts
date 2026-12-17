/**
 * The label set for one {@link PercentileColumnChart} column. Pure — no React, no
 * DOM — so which marks get named (and which are primary) is unit-testable apart
 * from how they render.
 */

import { medianOf, type BoxSummary } from './percentile-box-stats';

/**
 * How much a column can say at rest, chosen by measured cell width.
 *
 * - `side` — every primary label sits beside its own mark: all earned tail levels, the median and
 *   the average. p90/p95/p99 are what a voice engineer opens this panel for, so they are never
 *   hover-only when there is room.
 * - `cap` — no gutter for side labels, so the two most important numbers stack on the column
 *   itself: the deepest earned tail above its line, the median on its rule.
 * - `none` — anything at rest would collide with the neighbouring column.
 */
export type LabelMode = 'side' | 'cap' | 'none';

export interface ColumnLabel {
  label: string;
  value: number;
  /** Desired position, in % from the top of the plot. */
  target: number;
  /**
   * Worth a persistent place when the width allows: the tail percentiles this
   * chart exists to surface, plus the median and average. Everything else
   * (`p25`, `p75`, the whisker ends, the beyond-count) is context you go
   * looking for, so it waits for hover.
   */
  primary?: boolean;
}

/**
 * Everything a hovered column names — a superset of the labels visible at rest.
 * The chart places ALL of them in one `declutterLabels` pass, so a rest label's
 * `y` never changes when the hover set joins it — only its opacity does.
 */
export function buildColumnLabels(opts: {
  column: BoxSummary;
  /** Maps a value to % from the top of the plot. */
  topPct: (v: number) => number;
  /** Whether the `×` mean mark renders — see the chart's `meanOnScale`. */
  meanOnScale: boolean;
}): ColumnLabel[] {
  const { column, topPct } = opts;
  const { quartiles, band, whiskers, tail, beyondCount } = column;

  const labels: ColumnLabel[] = [];
  const push = (label: string, value: number, primary?: boolean) =>
    labels.push({ label, value, target: topPct(value), primary });

  if (quartiles) push('p75', quartiles.p75);
  // The band's edges are the percentiles a tail-only column exists to surface.
  if (band) {
    push(band.hi.label, band.hi.value, true);
    push(band.lo.label, band.lo.value, true);
  }
  if (whiskers) {
    // NOT `max`/`min`: a whisker end is the most extreme observation INSIDE the
    // fence, so with outliers present it is not the extreme of the data. Naming
    // it `max` beside a 28 s dot plotted above it would be false. The true
    // extremes stay reachable — each outlier dot reports its own value on hover,
    // and `beyondCount` carries `column.max` when the dots collapse to a count.
    push('high', whiskers.hi);
    push('low', whiskers.lo);
  }
  for (const t of tail) push(t.label, t.value, true);
  const median = medianOf(column);
  if (median !== undefined) push('median', median, true);
  if (quartiles) push('p25', quartiles.p25);
  if (opts.meanOnScale) push('avg', column.mean ?? 0, true);
  // "47 outliers · max 30,000 ms" — `outliers` rather than `beyond` so the wording
  // matches the panel caption, which is where the reader learns what a dot means.
  // Anchored on `column.max`, the value it names, like every other label: it used to
  // target `domainHi` and so sat at the top of the plot claiming a number from lower
  // down. If the max is genuinely off-scale, `topPct` pins it to the edge anyway.
  if (beyondCount > 0) push(`${beyondCount.toLocaleString()} outliers · max`, column.max);

  // The dots are never in this set — not even below `BOX_MIN_N`, where they are the
  // whole distribution. A gutter list of `turn N` labels beside a beeswarm gives the
  // reader no way to tell which label names which dot; each dot carries its own
  // tooltip instead, which puts the name on the mark itself.
  return labels;
}
