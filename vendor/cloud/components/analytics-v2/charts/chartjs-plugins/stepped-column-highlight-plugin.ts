import type { ChartType, Plugin } from 'chart.js';
import { getStepColumnBounds, normalizeSteppedMode } from './stepped-line-geometry';

const PLUGIN_ID = 'steppedColumnHighlight';

interface PluginOptions {
  enabled?: boolean;
  /** Base color (hex or rgb). Drawn as a faint full-height band over the hovered step. */
  color?: string;
  opacity?: number;
}

declare module 'chart.js' {
  interface PluginOptionsByType<TType extends ChartType = ChartType> {
    [PLUGIN_ID]?: PluginOptions;
  }
}

/**
 * Highlights the hovered step's full-width column — like `lkHistogramPlugin` highlights a bar —
 * instead of marking a single point. The column's x-extent comes from the dataset's `stepped` mode,
 * so it always matches the flat segment the hovered value occupies.
 */
export const steppedColumnHighlightPlugin: Plugin<'line', PluginOptions> = {
  id: PLUGIN_ID,
  defaults: {
    enabled: false,
    opacity: 0.14,
  },
  beforeDatasetsDraw(chart, _args, options) {
    if (!options.enabled) return;

    const active = chart.getActiveElements();
    if (!active || active.length === 0) return;

    const first = active[0];
    const datasetIndex = first?.datasetIndex ?? 0;
    const index = first?.index;
    if (index == null) return;

    const meta = chart.getDatasetMeta(datasetIndex);
    const points = meta?.data;
    const cur = points?.[index];
    if (cur === undefined) return;

    const { ctx, chartArea } = chart;
    if (!ctx) return;

    const mode = normalizeSteppedMode(chart.data.datasets[datasetIndex]?.stepped);
    const prev = points[index - 1];
    const next = points[index + 1];
    const { left, right } = getStepColumnBounds(cur, prev, next, mode, chartArea);
    if (!(right > left)) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(
      chartArea.left,
      chartArea.top,
      chartArea.right - chartArea.left,
      chartArea.bottom - chartArea.top,
    );
    ctx.clip();
    const opacity = options.opacity ?? 0.14;
    ctx.fillStyle = `rgb(from ${options.color ?? 'red'} r g b / ${opacity})`;
    ctx.fillRect(left, chartArea.top, right - left, chartArea.bottom - chartArea.top);
    ctx.restore();
  },
};
