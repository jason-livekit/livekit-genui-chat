import {
  Interaction,
  type ChartType,
  type InteractionItem,
  type InteractionModeFunction,
} from 'chart.js';
import { getRelativePosition } from 'chart.js/helpers';

declare module 'chart.js' {
  interface InteractionModeMap {
    bucketNearest: InteractionModeFunction;
  }
  interface PluginOptionsByType<TType extends ChartType = ChartType> {
    /** Not a plugin: the option the `bucketNearest` interaction mode reads. */
    bucketNearest?: { bucketMs?: number };
  }
}

/**
 * The x value a line dataset's point was drawn at — its bucket's start. The data is typed loosely
 * across chart types, so the shape is checked rather than assumed.
 */
function xValueAt(dataset: { data: unknown[] } | undefined, index: number): number | undefined {
  const datum = dataset?.data[index];
  if (typeof datum !== 'object' || datum === null || !('x' in datum)) return undefined;
  return typeof datum.x === 'number' ? datum.x : undefined;
}

/**
 * Chart.js's `index` mode picks the point nearest the pointer however far away it is, so on a
 * sparse chart a pointer over an empty stretch still lights up the closest point and its tooltip.
 * This mode picks the point whose bucket contains the pointer, and nothing when the pointer is over
 * a bucket with no drawn point. A bucket runs from its point's x for `bucketMs` (from the chart's
 * `plugins.bucketNearest` option), or to the next point when the width is unknown.
 */
const bucketNearest: InteractionModeFunction = (chart, e, options, useFinalPosition) => {
  const position = getRelativePosition(e, chart);
  const metas = chart.getSortedVisibleDatasetMetas();
  const reference = metas[0];
  const xScale = chart.scales['x'];
  if (reference === undefined || xScale === undefined) return [];

  const dataset = chart.data.datasets[reference.index];
  const bucketMs = chart.options.plugins?.bucketNearest?.bucketMs;
  const points = reference.data;

  let matchedIndex: number | undefined;
  for (let i = 0; i < points.length; i++) {
    const x = xValueAt(dataset, i);
    if (x === undefined) continue;
    const width =
      bucketMs ??
      (() => {
        const next = xValueAt(dataset, i + 1);
        const previous = xValueAt(dataset, i - 1);
        return next !== undefined ? next - x : previous !== undefined ? x - previous : undefined;
      })();
    // One point and no bucket size: there is no bucket to bound, so the nearest point it is.
    if (width === undefined) return Interaction.modes.index(chart, e, options, useFinalPosition);
    const left = xScale.getPixelForValue(x);
    const right = xScale.getPixelForValue(x + width);
    if (position.x >= left && position.x < right) {
      matchedIndex = i;
      break;
    }
  }
  if (matchedIndex === undefined) return [];

  // Like `index` mode, one item per dataset at that bucket — minus the points a null value skipped,
  // so a bucket that only the other side of a split chart fills reports nothing.
  const elements: InteractionItem[] = [];
  for (const meta of metas) {
    const element = meta.data[matchedIndex];
    // `skip` is the point element's own flag; the generic element type does not declare it.
    const skipped = element !== undefined && 'skip' in element && element.skip === true;
    if (element !== undefined && !skipped) {
      elements.push({ element, datasetIndex: meta.index, index: matchedIndex });
    }
  }
  return elements;
};

Interaction.modes.bucketNearest = bucketNearest;
