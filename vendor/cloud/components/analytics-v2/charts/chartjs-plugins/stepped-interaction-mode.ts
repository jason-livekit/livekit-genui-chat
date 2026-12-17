import { Interaction, type InteractionItem, type InteractionModeFunction } from 'chart.js';
import { getRelativePosition } from 'chart.js/helpers';
import { getStepColumnBounds, normalizeSteppedMode } from './stepped-line-geometry';

declare module 'chart.js' {
  interface InteractionModeMap {
    steppedNearest: InteractionModeFunction;
  }
}

/**
 * Chart.js's `index` mode picks the data point nearest to the cursor by pixel distance,
 * which partitions the chart at midpoints, not the bucket boundaries `steppedColumnHighlightPlugin`
 * and `patternFillPlugin` draw the hover highlight at. This mode picks whichever point's bucket
 * (per `getStepColumnBounds`) contains the cursor, so the hit box matches the highlight.
 */
const steppedNearest: InteractionModeFunction = (chart, e) => {
  const position = getRelativePosition(e, chart);
  const metas = chart.getSortedVisibleDatasetMetas();
  const referenceMeta = metas[0];
  if (referenceMeta === undefined) {
    return [];
  }

  const points = referenceMeta.data;
  const mode = normalizeSteppedMode(readSteppedOption(chart.data.datasets[referenceMeta.index]));
  const { chartArea } = chart;

  let matchedIndex: number | undefined;
  for (let i = 0; i < points.length; i++) {
    const cur = points[i];
    if (cur === undefined) {
      continue;
    }
    const { left, right } = getStepColumnBounds(cur, points[i - 1], points[i + 1], mode, chartArea);
    if (position.x >= left && position.x < right) {
      matchedIndex = i;
      break;
    }
  }
  if (matchedIndex === undefined) {
    return [];
  }

  const elements: InteractionItem[] = [];
  metas.forEach((meta) => {
    const element = meta.data[matchedIndex];
    if (element !== undefined) {
      elements.push({ element, datasetIndex: meta.index, index: matchedIndex });
    }
  });
  return elements;
};

Interaction.modes.steppedNearest = steppedNearest;

/**
 * `dataset` is typed as a union across every chart type, and some types declare their own
 * `stepped` option, so `in`-narrowing doesn't help. Narrow on the value's shape instead.
 */
function readSteppedOption(dataset: unknown): boolean | 'before' | 'after' | 'middle' | undefined {
  if (typeof dataset !== 'object' || dataset === null || !('stepped' in dataset)) {
    return undefined;
  }
  const { stepped } = dataset;
  if (
    typeof stepped === 'boolean' ||
    stepped === 'before' ||
    stepped === 'after' ||
    stepped === 'middle'
  ) {
    return stepped;
  }
  return undefined;
}
