import { timestampMs } from '@bufbuild/protobuf/wkt';
import { colorForTheme, type ChartTwoFaceColorName } from '@repo/bytes-core/colors/two-face-colors';
import type { Chart, LinearScaleOptions, TooltipItem } from 'chart.js';

import {
  AnalyticsUnit_Type,
  type AnalyticsTimeSeries_DataPoint,
} from '@/gen/proto/cloud_analytics_pb';
import { readableNumber, readableNumberAsParts } from '@/lib/readable-values/readable-numbers';
import { readableTimeRange, readableTimestamp } from '@/lib/readable-values/readable-time';
import { durationInMs } from '@/lib/time-utils';
import type { SelectedTimeDomain } from '../time-range/time-domain';

/**
 * Generate evenly spaced time points across the time domain.
 *
 * @remarks
 * - Mainly used to populate the time axis with labels even when there are no data points.
 */
export const generateEvenlySpacedTimePoints = (
  selectedTimeDomain: SelectedTimeDomain,
  numberOfPoints: number = 10,
): number[] => {
  const [start, end] = selectedTimeDomain;
  const duration = end - start;
  const step = duration / (numberOfPoints - 1);

  return Array.from({ length: numberOfPoints }, (_, i) => start + step * i);
};

/**
 * The steps a shared time-tick grid may use, smallest first. "Nice" in local clock terms: a
 * reader scanning stacked charts should meet 6:00, 9:00, 12:00 — not 6:23, 9:23.
 */
const TIME_TICK_STEPS_MS = [
  durationInMs({ minutes: 1 }),
  durationInMs({ minutes: 5 }),
  durationInMs({ minutes: 15 }),
  durationInMs({ minutes: 30 }),
  durationInMs({ hours: 1 }),
  durationInMs({ hours: 2 }),
  durationInMs({ hours: 3 }),
  durationInMs({ hours: 6 }),
  durationInMs({ hours: 12 }),
  durationInMs({ days: 1 }),
  durationInMs({ days: 2 }),
  durationInMs({ days: 7 }),
  durationInMs({ days: 14 }),
  durationInMs({ days: 30 }),
];

/**
 * One tick grid for every chart on a shared time domain.
 *
 * Chart.js generates ticks per chart from its own width, so a full-width chart and a half-width
 * one on the same domain end up on different grids — and reading a spike across stacked charts
 * means re-deriving the time on every plot. Every chart instead takes this grid, computed from
 * the domain alone at one page-wide budget, and a narrower chart thins it with
 * {@link thinTimeTicks} — a subset of the shared grid, never a different one.
 *
 * Ticks land on local clock boundaries. Alignment is taken from the domain start's UTC offset,
 * so a domain spanning a DST switch drifts by the changed hour on the far side — the same
 * tradeoff the auto generator makes.
 */
export function sharedTimeTickValues(
  domain: SelectedTimeDomain,
  /** The page-wide budget — one number for every chart, so the grids agree. */
  maxTicks = 6,
): number[] {
  const [start, end] = domain;
  if (!(end > start) || maxTicks < 1) return [];
  const span = end - start;
  let stepMs =
    TIME_TICK_STEPS_MS.find((step) => span / step <= maxTicks) ??
    TIME_TICK_STEPS_MS[TIME_TICK_STEPS_MS.length - 1]!;
  // Past the largest nice step, doubling keeps day alignment and respects the budget.
  while (span / stepMs > maxTicks) stepMs *= 2;

  // Local time is UTC plus the offset; snapping in that frame lands ticks on local boundaries.
  const offsetMs = -new Date(start).getTimezoneOffset() * durationInMs({ minutes: 1 });
  const first = Math.ceil((start + offsetMs) / stepMs) * stepMs - offsetMs;
  const ticks: number[] = [];
  for (let tick = first; tick <= end; tick += stepMs) ticks.push(tick);
  return ticks;
}

/** How much room one tick label needs before labels start colliding. */
const TICK_LABEL_WIDTH_PX = 90;

/**
 * Fits a shared tick grid to one chart's width by dropping every other tick, starting from the
 * first — so however narrow the chart, its ticks stay a subset of the grid its neighbours draw.
 */
export function thinTimeTicks(ticks: number[], width: number): number[] {
  let fitted = ticks;
  while (fitted.length > 1 && fitted.length * TICK_LABEL_WIDTH_PX > width) {
    fitted = fitted.filter((_, index) => index % 2 === 0);
  }
  return fitted;
}

/**
 * The shared grid fitted to one chart, or undefined when there is no grid to share — no domain,
 * or a degenerate one (end at or before start) that yields no instants. Undefined and not `[]`,
 * because the charts replace their ticks with whatever this returns: an empty grid must fall
 * back to the auto generator, never blank the axis.
 */
export function fittedTimeTicks(
  domain: SelectedTimeDomain | undefined,
  width: number,
): number[] | undefined {
  if (domain === undefined) return undefined;
  const ticks = thinTimeTicks(sharedTimeTickValues(domain), width);
  return ticks.length > 0 ? ticks : undefined;
}

/**
 * Estimates the width of one bucket in ms. Used to extend a stepped chart's auto-computed time
 * domain past the last data point, so its final bucket has room to render flat instead of ending
 * on a bare riser. (the first bucket already has this room naturally, since the domain starts at the
 * first point and the second point gives it width). Prefers the series' own `bucketSizeSeconds`;
 * falls back to the spacing between the last two data points.
 */
export function getBucketWidthMs(
  bucketSizeSeconds: number | undefined,
  dataPoints: readonly Pick<AnalyticsTimeSeries_DataPoint, 'timestamp'>[],
): number {
  if (bucketSizeSeconds) {
    return durationInMs({ seconds: bucketSizeSeconds });
  }
  const last = dataPoints[dataPoints.length - 1];
  const secondLast = dataPoints[dataPoints.length - 2];
  if (last?.timestamp === undefined || secondLast?.timestamp === undefined) {
    return 0;
  }
  return timestampMs(last.timestamp) - timestampMs(secondLast.timestamp);
}

/**
 * Returns suggested min and max values for empty charts. This is mainly cosmetic and to show what
 * data range is expected.
 *
 * @see {@link https://www.chartjs.org/docs/latest/axes/#axis-range-settings}
 */
export function suggestedLimitsByUnit(
  unit: AnalyticsUnit_Type | undefined,
): Pick<LinearScaleOptions, 'suggestedMin' | 'suggestedMax'> {
  switch (unit) {
    case AnalyticsUnit_Type.Quantity:
      return { suggestedMin: 0, suggestedMax: 10 };
    case AnalyticsUnit_Type.Seconds:
      return { suggestedMin: 0, suggestedMax: 60 };
    case AnalyticsUnit_Type.Percent:
      return { suggestedMin: 0, suggestedMax: 1 };
    case AnalyticsUnit_Type.Bytes:
      return { suggestedMin: 0, suggestedMax: 1e6 };
    case AnalyticsUnit_Type.BitsPerSecond:
      return { suggestedMin: 0, suggestedMax: 1e6 };
    case AnalyticsUnit_Type.Pixels:
      return { suggestedMin: 0, suggestedMax: 2000 };
    case AnalyticsUnit_Type.FramesPerSecond:
      return { suggestedMin: 0, suggestedMax: 60 };
    case AnalyticsUnit_Type.Milliseconds:
      return { suggestedMin: 0, suggestedMax: 1000 };
    default:
      return { suggestedMin: undefined, suggestedMax: undefined };
  }
}

/**
 * Returns a tooltip title callback that formats either a single timestamp or a time range when a
 * bucket size is provided.
 */
export function createTooltipTitleCallback(
  bucketSizeMs: number | undefined,
): (context: TooltipItem<'bar'>[] | TooltipItem<'line'>[]) => string | string[] | void {
  return function (context) {
    const timestamp = context[0]?.parsed?.x;
    if (timestamp !== undefined) {
      const bucketStartTs = Number(timestamp);
      if (bucketSizeMs === undefined) {
        return readableTimestamp(bucketStartTs, {
          formatOptions: {
            dateStyle: 'medium',
            timeStyle: 'medium',
          },
        });
      } else {
        const bucketEndTs = bucketStartTs + bucketSizeMs;
        return readableTimeRange(bucketStartTs, bucketEndTs, {
          formatOptions: {
            dateStyle: 'medium',
            timeStyle: 'medium',
          },
        });
      }
    } else {
      return '–';
    }
  };
}

/**
 * Moves any names listed in `seriesOrder` to the front, in that order — the result becomes
 * dataset draw order, so earlier entries render behind later ones. Everything else keeps its
 * original relative position. A no-op when `seriesOrder` is omitted or empty; callers that want a
 * different default order (e.g. alphabetical) should sort `names` themselves before calling this.
 */
export function orderSeriesNames(names: string[], seriesOrder?: string[]): string[] {
  if (!seriesOrder || seriesOrder.length === 0) {
    return names;
  }

  const priority = new Map(seriesOrder.map((name, index) => [name, index]));
  return [...names].sort((a, b) => {
    const aPriority = priority.get(a);
    const bPriority = priority.get(b);
    if (aPriority !== undefined && bPriority !== undefined) {
      return aPriority - bPriority;
    }
    if (aPriority !== undefined) {
      return -1;
    }
    if (bPriority !== undefined) {
      return 1;
    }
    // Neither name is listed — preserve their original relative order (stable sort).
    return 0;
  });
}

/**
 * Returns a y-axis tick callback, shared by the histogram and line charts so their axes format
 * alike. Ticks compact ("10K ms", not "10,000 ms") because the y gutter is sized for the widest
 * label and a tick is a scale marker, not an exact reading; the ms formatter pins standard
 * notation for exact readings, so the callback compacts the number itself and appends the unit.
 */
export function createYTickCallback(
  unitType: AnalyticsUnit_Type | undefined,
): (value: string | number) => string {
  return (value) => {
    if (typeof value !== 'number' || isNaN(value)) {
      console.warn(`Y-axis value is not a number. Got: ${value}`);
      return '';
    }
    return unitType === AnalyticsUnit_Type.Milliseconds
      ? `${readableNumber(value)} ms`
      : readableNumber(value, { unit: unitType, formatOptions: { unitDisplay: 'short' } });
  };
}

export function readableTooltipValue(
  value: number | null | undefined,
  unitType: AnalyticsUnit_Type | undefined,
): string {
  if (typeof value !== 'number') {
    return '—';
  }
  return readableNumberAsParts(value, {
    unit: unitType,
    formatOptions: { notation: 'standard' },
  })
    .map((part) => part.value)
    .join('');
}

/** Returns a tooltip label and value callback that formats the value based on the unit type. */
export function createTooltipLabelAndValueCallback(
  unitType: AnalyticsUnit_Type | undefined,
): (context: TooltipItem<'bar'> | TooltipItem<'line'>) => string | string[] | void {
  return function (context) {
    const label = context.dataset?.label ?? '—';
    return [label, readableTooltipValue(context.parsed?.y, unitType)];
  };
}

/** p50 renders as a neutral line. Non-p50 names fall back to positional colors. */
export function percentileSeriesColor(name: string): ChartTwoFaceColorName | undefined {
  return name.toLowerCase() === 'p50' ? 'chartNeutral' : undefined;
}

/** 10% stroke so hovered series stay readable against the others. */
export function fadeStroke(hex: string): string {
  return `${hex}1a`;
}

/**
 * The zoom plugin's drag-select rectangle: max-contrast ink at low opacity, so it reads on
 * either theme without a color of its own. `color-mix` blends the resolved token toward
 * transparent — the theme's own fg0 hex, not a hardcoded rgba, drives the fill and border.
 */
export function dragSelectStyle(theme: 'light' | 'dark'): {
  backgroundColor: string;
  borderColor: string;
  borderWidth: number;
} {
  const ink = colorForTheme('fg0', theme);
  const fillPct = theme === 'light' ? 8 : 12;
  const borderPct = theme === 'light' ? 32 : 40;
  return {
    backgroundColor: `color-mix(in srgb, ${ink} ${fillPct}%, transparent)`,
    borderColor: `color-mix(in srgb, ${ink} ${borderPct}%, transparent)`,
    borderWidth: 1,
  };
}

/**
 * The bucket a chart click landed in: `index` mode without `intersect`, so a click anywhere in
 * the bucket's X column counts, not only on a drawn point or segment. Returns the bucket's
 * timestamp in ms — the same `x` its points render at — or undefined for a click outside every
 * column. A zoom drag never produces one of these: the zoom plugin swallows the click that ends
 * a past-threshold drag (its `filterNextClick`), so brush and click coexist cleanly.
 */
export function bucketTimestampAtEvent(chart: Chart, native: Event): number | undefined {
  const first = chart.getElementsAtEventForMode(native, 'index', { intersect: false }, false)[0];
  if (first === undefined) return undefined;
  const point = chart.data.datasets[first.datasetIndex]?.data[first.index];
  if (point === null || point === undefined || typeof point !== 'object') return undefined;
  if (!('x' in point) || typeof point.x !== 'number') return undefined;
  return point.x;
}

/**
 * The x-range a just-finished brush covers, read in the charts' `onZoomComplete`. Undefined for
 * the re-entrant `onZoomComplete` that `resetZoom` fires on itself (`bounds.x` is cleared by
 * then) — callers must treat that as "not a brush", or the reset would recurse forever.
 * Rounded to whole ms: the pixel-to-value conversion yields fractions no consumer wants in a
 * time range.
 */
export function brushedXRange(chart: Chart): { startMs: number; endMs: number } | undefined {
  const bounds = chart.getZoomedScaleBounds();
  if (bounds.x === undefined) return undefined;
  return { startMs: Math.round(bounds.x.min), endMs: Math.round(bounds.x.max) };
}

/**
 * The pixel rectangle a time range occupies on the chart, clamped to the plot area. Positions
 * are canvas-relative, and the canvas sits at the top-left of each chart's `relative` wrapper —
 * so an absolutely-placed div in that wrapper can redraw a brush selection after the chart
 * un-zooms (the zoom plugin erases its own drag rectangle then).
 */
export function brushSelectionRect(
  chart: Chart,
  startMs: number,
  endMs: number,
): { left: number; top: number; width: number; height: number } {
  const { chartArea } = chart;
  const xScale = chart.scales['x'];
  const left = Math.max(chartArea.left, xScale?.getPixelForValue(startMs) ?? chartArea.left);
  const right = Math.min(chartArea.right, xScale?.getPixelForValue(endMs) ?? chartArea.right);
  return {
    left,
    top: chartArea.top,
    width: Math.max(0, right - left),
    height: chartArea.bottom - chartArea.top,
  };
}
