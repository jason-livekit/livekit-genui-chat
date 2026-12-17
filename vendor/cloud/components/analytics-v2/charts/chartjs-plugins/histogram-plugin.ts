import { createSquareDotPattern } from '@repo/bytes-react';
import { rawColors } from '@repo/bytes-core/colors/raw-colors';
import type { ChartType, Plugin } from 'chart.js';

export const PLUGIN_ID = 'lkHistogram';

interface PluginOptions {
  enabled: boolean;
  /** The thickness of the line at the top of the bar. */
  lineWidth: number;
  hexColor: string;
  /** As hex color */
  hoverBarBackgroundColor: string;
  /**
   * When true (default), the plugin applies its TIME-AXIS alignment behaviors: shifting each bar
   * half a bar-width to the right (`afterDatasetsUpdate`) and defaulting `minBarLength` to
   * `lineWidth` (`beforeUpdate`) so near-zero buckets stay visible. Set to `false` for a
   * categorical (grouped/stacked) axis, where Chart.js's own category-scale centering is already
   * correct and a forced minimum bar length would misrepresent true zero/near-zero values.
   */
  alignBarsToIntervalStart: boolean;
  theme: 'light' | 'dark';
}

// Extend Chart.js types to include our custom plugin
declare module 'chart.js' {
  interface PluginOptionsByType<TType extends ChartType = ChartType> {
    [PLUGIN_ID]?: Partial<PluginOptions>;
    data: {
      datasets: {
        [PLUGIN_ID]?: Partial<PluginOptions>;
      }[];
    };
  }
}

export const lkHistogramPlugin: Plugin<'bar', PluginOptions> = {
  id: PLUGIN_ID,

  defaults: {
    enabled: true,
    lineWidth: 1.5,
    hexColor: rawColors.red['500'],
    hoverBarBackgroundColor: rawColors['gray-dark']['500'],
    alignBarsToIntervalStart: true,
    theme: 'dark',
  },

  afterDatasetsUpdate(chart, _args, options) {
    if (options.alignBarsToIntervalStart === false) return;

    /**
     * Shift the bar half a bar to the right so the bar aligns with the time axis. Impl. source:
     * https://github.com/chartjs/Chart.js/discussions/10433
     */
    for (let i = 0; i < chart.data.datasets.length; i++) {
      const m = chart.getDatasetMeta(i);
      m.data.forEach((d) => {
        const { x, width } = d.getProps(['x', 'width']);
        d.x = x + width / 2;
      });
    }
  },

  /** Draw a full-height, bar-width hover column behind the bars to highlight the hovered index. */
  beforeDatasetsDraw(chart, _args, options) {
    if (!options.enabled) return;

    const active = chart.getActiveElements();
    if (!active || active.length === 0) return;

    const firstActive = active[0];
    const datasetIndex = firstActive?.datasetIndex;
    const elementIndex = firstActive?.index;
    if (datasetIndex == null || elementIndex == null) return;
    const activeMeta = chart.getDatasetMeta(datasetIndex);
    const activeElement = activeMeta?.data?.[elementIndex];
    if (!activeElement) return;

    const { ctx, chartArea } = chart;
    if (!ctx) return;
    const { x, width } = activeElement.getProps(['x', 'width']);

    // Guard against invalid sizes
    if (!isFinite(x) || !isFinite(width) || width <= 0) return;

    ctx.save();
    // Clip to chart area so the highlight does not bleed into axes/padding
    ctx.beginPath();
    ctx.rect(
      chartArea.left,
      chartArea.top,
      chartArea.right - chartArea.left,
      chartArea.bottom - chartArea.top,
    );
    ctx.clip();

    const startX = x - width / 2;
    const overlayHeight = chartArea.bottom - chartArea.top;
    ctx.fillStyle = `rgb(from ${options.hoverBarBackgroundColor} r g b / 0.3)`;
    ctx.fillRect(startX, chartArea.top, width, overlayHeight);

    ctx.restore();
  },

  beforeUpdate(chart, _args, options) {
    if (options?.enabled === false) {
      return;
    }
    if (options.alignBarsToIntervalStart === false) {
      return;
    }

    // Set minBarLength on each dataset if not already set. Chart.js recommends mutating
    // config in place so other options are preserved and update loops are avoided.
    // @see https://www.chartjs.org/docs/latest/developers/updates.html#updating-options
    chart.config.data.datasets.forEach((dataset) => {
      if (dataset.minBarLength === undefined) {
        (dataset as { minBarLength?: number }).minBarLength = options.lineWidth;
      }
    });
  },

  afterDatasetsDraw(chart, _args, options) {
    if (!options.enabled) return;

    const { ctx } = chart;
    if (!ctx) return;
    const { datasets } = chart.data;

    ctx.save();
    // Set up clipping to respect chart area boundaries
    const { left, right, top, bottom } = chart.chartArea;
    ctx.imageSmoothingEnabled = false;
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();

    // Iterate through each dataset
    datasets.forEach((dataset, datasetIndex) => {
      const meta = chart.getDatasetMeta(datasetIndex);
      //@ts-expect-error lkHistogram is not typed correctly.
      const hexColor = dataset.lkHistogram?.hexColor;

      if (meta.type !== 'bar' || !meta.visible) return;

      // Iterate through each bar in the dataset
      meta.data.forEach((bar) => {
        // @ts-expect-error skip seems to be a property of the element.
        if (!bar.active && bar.skip) return;

        const { x, y, width, height } = bar.getProps(['x', 'y', 'width', 'height']);

        if (height === 0) return;

        const startX = x - width / 2;
        const barTop = y;

        // Draw the full bar background with pattern
        const isHovered = bar.active;
        const pattern = createSquareDotPattern(hexColor, options.theme, isHovered);

        ctx.fillStyle = pattern;
        ctx.fillRect(startX, barTop, width, height);

        // Use the bar's border color for top border
        ctx.fillStyle = hexColor;

        // Calculate top border dimensions
        const lineWidthClipped = Math.min(options.lineWidth, height);

        // Draw the top border as a simple rectangle
        ctx.fillRect(startX, y, width, lineWidthClipped);
      });
    });

    // Restore the canvas state
    ctx.restore();
  },
};
