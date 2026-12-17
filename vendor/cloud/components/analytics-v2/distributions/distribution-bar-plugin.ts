import { createSquareDotPattern } from '@repo/bytes-react';
import type { Plugin } from 'chart.js';

interface LkDistributionBarOptions {
  hexColor: string;
  theme: 'light' | 'dark';
  /**
   * Draw this segment faded, for de-emphasizing everything but the one being hovered. Defaults to
   * fully opaque.
   */
  opacity?: number;
  /** Painted under the dot pattern when set — the hovered segment's tint. */
  hoverFill?: string;
}

/**
 * Chart.js plugin that draws the same square-dot pattern fill used by the histogram plugin, adapted
 * for horizontal stacked bars. Each dataset supplies its color via `lkDistributionBar.hexColor`.
 *
 * After the default bar draw, the plugin overlays:
 *
 * 1. A semitransparent dotted pattern fill over the bar area.
 * 2. A solid color border on the leading (right) edge of each segment.
 */
export const distributionBarPlugin: Plugin<'bar'> = {
  id: 'lkDistributionBar',

  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    if (!ctx) return;
    const { datasets } = chart.data;
    const { left, right, top, bottom } = chart.chartArea;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();

    const lineWidth = 1.5;

    datasets.forEach((dataset, datasetIndex) => {
      const meta = chart.getDatasetMeta(datasetIndex);
      // @ts-expect-error lkDistributionBar is a custom per-dataset option (same pattern as lkHistogram).
      const opts = dataset.lkDistributionBar as LkDistributionBarOptions | undefined;
      if (!opts?.hexColor || meta.type !== 'bar' || !meta.visible) return;

      const hexColor = opts.hexColor;
      const theme = opts.theme;
      ctx.globalAlpha = opts.opacity ?? 1;

      meta.data.forEach((bar) => {
        const { x, y, height, base } = bar.getProps(['x', 'y', 'height', 'base']);

        const barWidth = Math.abs(x - base);
        if (barWidth === 0) return;

        const barLeft = Math.min(x, base);
        const barTop = y - height / 2;

        // Hover tint under the pattern
        if (opts.hoverFill !== undefined) {
          ctx.fillStyle = opts.hoverFill;
          ctx.fillRect(barLeft, barTop, barWidth, height);
        }

        // Pattern fill
        const pattern = createSquareDotPattern(hexColor, theme);
        ctx.fillStyle = pattern;
        ctx.fillRect(barLeft, barTop, barWidth, height);

        // Solid border on the leading (right) edge
        ctx.fillStyle = hexColor;
        const borderLeft = Math.max(x, base) - lineWidth;
        ctx.fillRect(borderLeft, barTop, lineWidth, height);
      });
    });

    ctx.restore();
  },
};
