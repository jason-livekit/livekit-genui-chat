import { rawColors } from '@repo/bytes-core/colors/raw-colors';
import type { ChartType, Plugin } from 'chart.js';

import type { ReferenceLineLayout } from '../ReferenceLineLabel';

export const PLUGIN_ID = 'lkReferenceLine';

interface PluginOptions {
  enabled: boolean;
  value: number;
  label: string;
  color: string;
  font: { size: number; family: string };
  lineWidth: number;
  lineDash: number[];
  labelGap: number;
  /** Ceiling on the space the name may claim, so a long one truncates instead of shrinking the plot. */
  maxLabelWidth: number;
  formatValue: (value: number) => string;
  /**
   * Set to false when the host renders the value itself — a scrolling chart pins its own copy so the
   * value doesn't slide out from under the axis gutter.
   */
  drawValue: boolean;
  /**
   * Set to false when the host draws the name above the line rather than past its right end, so
   * the line can run the full width.
   */
  reserveLabelSpace: boolean;
  /** Reports the line's laid-out position so the host can place the DOM name against it. */
  onLayout: (layout: ReferenceLineLayout | undefined) => void;
}

declare module 'chart.js' {
  interface PluginOptionsByType<TType extends ChartType = ChartType> {
    lkReferenceLine?: Partial<PluginOptions>;
  }
}

function measuredLabelWidth(
  ctx: CanvasRenderingContext2D,
  options: { label: string; font: { size: number; family: string } },
): number {
  ctx.save();
  ctx.font = `${options.font.size}px ${options.font.family}`;
  const width = ctx.measureText(options.label).width;
  ctx.restore();
  return width;
}

export const lkReferenceLinePlugin: Plugin<'bar' | 'line', PluginOptions> = {
  id: PLUGIN_ID,

  defaults: {
    enabled: false,
    value: 0,
    label: '',
    color: rawColors['gray-dark']['400'],
    font: { size: 11, family: 'sans-serif' },
    lineWidth: 1,
    lineDash: [2, 4],
    labelGap: 6,
    maxLabelWidth: 96,
    formatValue: (value: number) => String(value),
    drawValue: true,
    reserveLabelSpace: true,
    onLayout: () => {},
  },

  beforeLayout(chart, _args, options) {
    if (!options.enabled || !options.reserveLabelSpace) return;

    const { ctx } = chart;
    if (!ctx) return;

    const labelWidth = measuredLabelWidth(ctx, options);
    const needed = Math.ceil(Math.min(labelWidth, options.maxLabelWidth)) + options.labelGap;
    const layout = (chart.options.layout ??= {});
    const padding = layout.padding;

    if (padding === undefined) {
      layout.padding = { right: needed };
    } else if (typeof padding === 'number') {
      layout.padding = {
        top: padding,
        bottom: padding,
        left: padding,
        right: Math.max(padding, needed),
      };
    } else if ('right' in padding) {
      padding.right = Math.max(padding.right ?? 0, needed);
    }
  },

  afterLayout(chart, _args, options) {
    if (!options.enabled) {
      options.onLayout(undefined);
      return;
    }

    const { ctx, chartArea } = chart;
    const scale = chart.scales.y;
    if (!ctx || !scale) return;

    const y = scale.getPixelForValue(options.value);
    if (!Number.isFinite(y) || y < chartArea.top || y > chartArea.bottom) {
      options.onLayout(undefined);
      return;
    }

    options.onLayout({
      y,
      labelWidth: measuredLabelWidth(ctx, options),
      rightInset: chart.width - chartArea.right,
    });
  },

  afterDatasetsDraw(chart, _args, options) {
    if (!options.enabled) return;

    const { ctx, chartArea } = chart;
    const scale = chart.scales.y;
    if (!ctx || !scale) return;

    const y = scale.getPixelForValue(options.value);
    if (!Number.isFinite(y) || y < chartArea.top || y > chartArea.bottom) return;

    ctx.save();

    if (options.drawValue) {
      ctx.font = `${options.font.size}px ${options.font.family}`;
      ctx.fillStyle = options.color;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      ctx.fillText(options.formatValue(options.value), chartArea.left - options.labelGap, y);
    }

    ctx.beginPath();
    ctx.moveTo(chartArea.left, y);
    ctx.lineTo(chartArea.right, y);
    ctx.lineWidth = options.lineWidth;
    ctx.strokeStyle = options.color;
    ctx.setLineDash(options.lineDash);
    ctx.stroke();

    ctx.restore();
  },
};
