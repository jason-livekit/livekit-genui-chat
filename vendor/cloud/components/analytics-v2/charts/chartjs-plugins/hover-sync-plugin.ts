import type { Chart, ChartType, Plugin } from 'chart.js';

const PLUGIN_ID = 'hoverSync';

interface HoverSyncPluginOptions {
  enabled?: boolean;
  /**
   * Read at draw time rather than passed by value: the time changes on every mousemove, and
   * options that change would force a chart update per frame. The caller keeps it in a ref.
   */
  getTimeMs?: () => number | undefined;
  color?: string;
}

declare module 'chart.js' {
  interface PluginOptionsByType<TType extends ChartType = ChartType> {
    [PLUGIN_ID]?: HoverSyncPluginOptions;
  }
}

/**
 * The neighbour half of the synced crosshair: a rule at the instant some *other* chart is
 * hovering, in the same dashed style as the chart's own crosshair. The hovered chart itself
 * draws nothing here — its own crosshair or column highlight already marks the spot.
 */
export const hoverSyncPlugin: Plugin<ChartType, HoverSyncPluginOptions> = {
  id: PLUGIN_ID,
  defaults: {
    color: 'red',
  },
  afterDatasetsDraw: (chart: Chart, _args, options) => {
    if (options.enabled !== true || options.getTimeMs === undefined) return;
    const timeMs = options.getTimeMs();
    if (timeMs === undefined) return;
    const xScale = chart.scales['x'];
    const { ctx, chartArea } = chart;
    if (xScale === undefined || !ctx || !chartArea) return;
    const x = xScale.getPixelForValue(timeMs);
    // The neighbour's domain can be narrower than the hovered chart's.
    if (!Number.isFinite(x) || x < chartArea.left || x > chartArea.right) return;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.lineWidth = 1;
    ctx.strokeStyle = options.color ?? 'red';
    ctx.setLineDash([2, 4]);
    ctx.stroke();
    ctx.restore();
  },
};
