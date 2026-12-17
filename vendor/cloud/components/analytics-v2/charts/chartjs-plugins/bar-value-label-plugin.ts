import { rawColors } from '@repo/bytes-core/colors/raw-colors';
import type { ChartType, Plugin } from 'chart.js';

export const PLUGIN_ID = 'lkBarValueLabel';

interface PluginOptions {
  enabled: boolean;
  gap: number;
  minSpacing: number;
  color: string;
  font: { size: number; family: string };
  /**
   * How the segments at one index become the labelled value. `sum` for a stacked chart, where the
   * bar's height is the segments added up; `max` for an unstacked one, where the segments overlap
   * and the tallest is what the label sits above.
   */
  combine: 'sum' | 'max';
  formatValue: (value: number) => string;
}

declare module 'chart.js' {
  interface PluginOptionsByType<TType extends ChartType = ChartType> {
    lkBarValueLabel?: Partial<PluginOptions>;
  }
}

export function barValueLabelPaddingTop(options: { fontSize: number; gap: number }): number {
  return Math.ceil(options.fontSize * 1.15) + options.gap;
}

function parsedYValue(raw: unknown): number | undefined {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : undefined;
  }
  if (typeof raw === 'object' && raw !== null && 'y' in raw) {
    const { y } = raw;
    return typeof y === 'number' && Number.isFinite(y) ? y : undefined;
  }
  return undefined;
}

interface LabelBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function labelsCollide(a: LabelBox, b: LabelBox, minSpacing: number): boolean {
  const horizontally = a.left < b.right + minSpacing && b.left < a.right + minSpacing;
  const vertically = a.top < b.bottom + minSpacing && b.top < a.bottom + minSpacing;
  return horizontally && vertically;
}

export const lkBarValueLabelPlugin: Plugin<'bar', PluginOptions> = {
  id: PLUGIN_ID,

  defaults: {
    enabled: false,
    gap: 12,
    minSpacing: 4,
    color: rawColors.white,
    font: { size: 11, family: 'sans-serif' },
    combine: 'sum',
    formatValue: (value: number) => String(value),
  },

  afterDatasetsDraw(chart, _args, options) {
    if (!options.enabled) return;

    const { ctx } = chart;
    if (!ctx) return;

    const visibleDatasetIndices: number[] = [];
    for (let i = 0; i < chart.data.datasets.length; i++) {
      const meta = chart.getDatasetMeta(i);
      if (meta.type === 'bar' && meta.visible) {
        visibleDatasetIndices.push(i);
      }
    }
    if (visibleDatasetIndices.length === 0) return;

    const pointCount = Math.max(
      ...visibleDatasetIndices.map((i) => chart.getDatasetMeta(i).data.length),
    );

    ctx.save();
    ctx.font = `${options.font.size}px ${options.font.family}`;
    ctx.fillStyle = options.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    const drawnLabels: LabelBox[] = [];

    for (let index = 0; index < pointCount; index++) {
      let value = 0;
      let hasValue = false;
      let x: number | undefined;
      let barTop = Number.POSITIVE_INFINITY;

      for (const datasetIndex of visibleDatasetIndices) {
        const segment = parsedYValue(chart.data.datasets[datasetIndex]?.data[index]);
        if (segment === undefined) continue;

        const element = chart.getDatasetMeta(datasetIndex).data[index];
        if (element === undefined) continue;

        const { x: elementX, y: elementY } = element.getProps(['x', 'y']);
        if (!Number.isFinite(elementX) || !Number.isFinite(elementY)) continue;

        value = options.combine === 'sum' ? value + segment : Math.max(value, segment);
        hasValue = true;
        x ??= elementX;
        barTop = Math.min(barTop, elementY);
      }

      if (!hasValue || x === undefined) continue;

      const text = options.formatValue(value);
      const halfWidth = ctx.measureText(text).width / 2;
      const bottom = barTop - options.gap;
      const label: LabelBox = {
        left: x - halfWidth,
        right: x + halfWidth,
        top: bottom - options.font.size,
        bottom,
      };

      if (label.top < 0 || label.left < 0 || label.right > chart.width) continue;
      if (drawnLabels.some((other) => labelsCollide(label, other, options.minSpacing))) continue;

      ctx.fillText(text, x, label.bottom);
      drawnLabels.push(label);
    }

    ctx.restore();
  },
};
