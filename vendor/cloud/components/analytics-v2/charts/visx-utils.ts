/**
 * @deprecated This file contains utilities for the legacy visx-based charts. For new charts, use
 *   the colors from '@repo/bytes-core/colors/two-face-colors' instead. This file is kept for
 *   backward compatibility with legacy components (TimeSeriesLineChart, TrendGraphWithSummary).
 */

import { buildChartTheme } from '@visx/xychart';

import type { AnalyticsUnit_Type } from '@/gen/proto/cloud_analytics_pb';
import { readableValueByUnit } from '@/lib/readable-value';

/** @deprecated Use colors from '@repo/bytes-core/colors/two-face-colors' instead. */
export const chartColors = [
  'oklch(var(--lk-color-chart1))',
  'oklch(var(--lk-color-chart2))',
  'oklch(var(--lk-color-chart3))',
  'oklch(var(--lk-color-chart4))',
  'oklch(var(--lk-color-chart5))',
  'oklch(var(--lk-color-chart6))',
  'oklch(var(--lk-color-chart7))',
  'oklch(var(--lk-color-chart8))',
] as const;

/**
 * @deprecated This theme is for the legacy visx-based charts. New Chart.js-based charts handle
 *   theming internally.
 */
export const XYChartTheme = buildChartTheme({
  backgroundColor: 'oklch(var(--lk-color-bg0) / 1.0)',
  colors: [...chartColors],
  tickLength: 0,
  gridColor: 'oklch(var(--lk-color-separator1) / 1.0)',
  gridColorDark: 'light', // used for axis baseline if x/yxAxisLineStyles not set
});

const CHARACTER_WIDTH = 8.1; // px
/**
 * @deprecated This utility is for the legacy visx-based charts. New Chart.js-based charts handle
 *   axis label sizing internally.
 */
export function maxCharacterCount(
  values: number[],
  unit: AnalyticsUnit_Type,
  options?: { charWidthInPx?: number },
) {
  const charWidthInPx = options?.charWidthInPx ?? CHARACTER_WIDTH;
  const maxCharCount = values.reduce((max, value) => {
    const valueStr = readableValueByUnit(value, unit);
    return Math.max(max, valueStr.length);
  }, 0);
  return maxCharCount * charWidthInPx;
}
