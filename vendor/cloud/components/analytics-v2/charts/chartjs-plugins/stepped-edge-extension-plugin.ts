import type { ChartType, Plugin } from 'chart.js';
import { normalizeSteppedMode } from './stepped-line-geometry';

const PLUGIN_ID = 'steppedEdgeExtension';

interface PluginOptions {
  enabled?: boolean;
}

declare module 'chart.js' {
  interface PluginOptionsByType<TType extends ChartType = ChartType> {
    [PLUGIN_ID]?: PluginOptions;
  }
}

/**
 * Extends a stepped line's first and last flat segments out to the chart's left/right edges. A
 * bucketed time series rarely has its visible time domain end exactly at its first/last data
 * point, and without this the roofline stops abruptly wherever the data happens to run out instead
 * of reading as a continuation of more data.
 */
export const steppedEdgeExtensionPlugin: Plugin<'line', PluginOptions> = {
  id: PLUGIN_ID,
  afterDatasetDraw(chart, args, options) {
    if (options?.enabled !== true) {
      return;
    }

    const dataset = chart.data.datasets[args.index];
    const meta = chart.getDatasetMeta(args.index);
    if (dataset === undefined || meta.visible !== true) {
      return;
    }
    if (normalizeSteppedMode(dataset.stepped) === undefined) {
      return;
    }

    const color = typeof dataset.borderColor === 'string' ? dataset.borderColor : undefined;
    if (color === undefined) {
      return;
    }

    const { ctx, chartArea } = chart;
    if (!ctx) return;

    const points = meta.data;
    const first = points[0];
    const last = points[points.length - 1];
    if (first === undefined || last === undefined) {
      return;
    }

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = typeof dataset.borderWidth === 'number' ? dataset.borderWidth : 1.5;

    if (first.x > chartArea.left) {
      ctx.beginPath();
      ctx.moveTo(chartArea.left, first.y);
      ctx.lineTo(first.x, first.y);
      ctx.stroke();
    }
    if (last.x < chartArea.right) {
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(chartArea.right, last.y);
      ctx.stroke();
    }
    ctx.restore();
  },
};
