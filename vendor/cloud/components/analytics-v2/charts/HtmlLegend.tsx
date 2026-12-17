'use client';

import { useCallback, useState } from 'react';
import type { ChartTwoFaceColorName } from '@repo/bytes-core/colors/two-face-colors';
import type { ChartType, LegendItem, Plugin } from 'chart.js';
import { cn } from '@repo/bytes-react';

import { orderSeriesNames } from './chart-helper';
import { PLUGIN_ID as LK_HISTOGRAM_PLUGIN_ID } from './chartjs-plugins/histogram-plugin';

/**
 * Renders the legend row above a chart's plot.
 *
 * The row holds its height even while `legendItems` is still empty. `htmlLegendPlugin` produces
 * the items from inside Chart.js's own update, so they reach React one commit after the chart has
 * drawn — and the charts lay the legend and the plot out as two rows of a fixed-height grid. A row
 * that collapsed while empty would hand the plot the legend's height on that first frame and take
 * it back as soon as the items landed, which reads as the chart rendering too big and then scaling
 * down. The row never wraps and `text-xs` sets a 1rem line box, so one reserved line matches the
 * populated height exactly and nothing moves once the items arrive.
 */
export function ChartLegend(props: {
  legendItems: ReturnType<typeof useLegend>['legendItems'];
  /** For the host to adjust spacing when the legend shares its row with other content. */
  className?: string;
}) {
  return (
    <ul
      aria-label="Chart legend"
      className={cn(
        'text-fg3 mb-3 flex min-h-4 flex-wrap gap-x-4 gap-y-1.5 text-xs select-none',
        props.className,
      )}
    >
      {props.legendItems.map((item) => (
        <li
          key={item.text}
          className="group flex cursor-pointer items-center gap-1.5"
          onClick={(e) => item.onClick?.(e.metaKey || e.ctrlKey)}
        >
          <span
            className={cn('rounded-px inline-block size-1.5', !item.visible && 'bg-fg4')}
            style={item.visible ? { backgroundColor: item.color } : undefined}
          />
          {/* One series name cannot be allowed to wrap the row: the legend and the plot are two
              rows of a fixed-height grid, and a model series carries its provider, which for a
              self-hosted endpoint is a 70-character host. Clamped to one line, full name on
              hover. */}
          <span
            title={item.text}
            className={cn(
              'max-w-[28ch] truncate text-xs',
              item.visible
                ? 'text-fg3 group-hover:text-fg2 transition-colors'
                : 'text-fg4 line-through',
            )}
          >
            {item.text}
          </span>
        </li>
      ))}
    </ul>
  );
}

const PLUGIN_ID = 'htmlLegend';

interface PluginOptions {
  display: boolean;
  onLegendItems: (items: LegendItemExtended[]) => void;
  onToggle?: (label: string, isolate: boolean) => boolean;
  /**
   * Legend entries in this order, by series label. Unlisted entries keep dataset order at the
   * end. Without it the legend follows the datasets — which for a stacked chart is bottom-up
   * stack order, not always the order the entries read best in.
   */
  order?: string[];
}

declare module 'chart.js' {
  interface PluginOptionsByType<TType extends ChartType = ChartType> {
    [PLUGIN_ID]?: PluginOptions;
  }
}

export interface LegendItemExtended extends LegendItem {
  color: string;
  colorName?: ChartTwoFaceColorName;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onClick?: (isolate: boolean) => void;
  visible: boolean;
}

export const htmlLegendPlugin: Plugin<ChartType, PluginOptions> = {
  id: PLUGIN_ID,
  afterUpdate(chart, _args, options) {
    if (!options.display) {
      return;
    }
    // @ts-expect-error Fix this
    const labels: LegendItem[] = chart.options.plugins.legend.labels.generateLabels(chart);
    // Listed entries first, in `order`; the rest keep dataset order — the same
    // `orderSeriesNames` rule the charts apply to the stack, so the two cannot drift.
    const byDataset = [...labels].sort((a, b) => (a.datasetIndex ?? 0) - (b.datasetIndex ?? 0));
    const rank = new Map(
      orderSeriesNames(
        byDataset.map((item) => item.text ?? ''),
        options.order,
      ).map((name, index) => [name, index]),
    );
    const items = byDataset
      .sort((a, b) => (rank.get(a.text ?? '') ?? 0) - (rank.get(b.text ?? '') ?? 0))
      .map((item) => {
        const datasetIndex = item.datasetIndex ?? -1;
        const dataset = chart.data.datasets[datasetIndex];
        // Line datasets identify by borderColor. backgroundColor (and thus the legend's fillStyle) can
        // be 'transparent' for a series drawn with the dot-grid fill, which would leave the swatch
        // invisible — so fall back to borderColor for the legend color.
        const borderColor =
          typeof dataset?.borderColor === 'string' ? dataset.borderColor : undefined;

        const color = chart.isPluginEnabled(LK_HISTOGRAM_PLUGIN_ID)
          ? // @ts-expect-error lkHistogram is not typed on the dataset
            (dataset?.lkHistogram?.hexColor ?? 'red')
          : (borderColor ?? (typeof item.fillStyle === 'string' ? item.fillStyle : undefined));
        const colorName = chart.isPluginEnabled(LK_HISTOGRAM_PLUGIN_ID)
          ? // @ts-expect-error lkHistogram is not typed on the dataset
            dataset?.lkHistogram?.colorName
          : // @ts-expect-error colorName is attached by LineChart
            dataset?.colorName;

        return {
          ...item,
          color: color,
          colorName,
          onMouseEnter: () => {},
          onMouseLeave: () => {},
          onClick: (isolate: boolean) => {
            const label = item.text;
            if (label !== undefined && options.onToggle?.(label, isolate) === true) {
              return;
            }
            const total = chart.data.datasets.length;
            const clickedVisible = chart.isDatasetVisible(datasetIndex);
            if (isolate) {
              let visibleCount = 0;
              for (let i = 0; i < total; i++) {
                if (chart.isDatasetVisible(i)) visibleCount += 1;
              }
              const isolate = !(visibleCount === 1 && clickedVisible);
              for (let i = 0; i < total; i++) {
                const shouldShow = isolate ? i === datasetIndex : true;
                chart.setDatasetVisibility(i, shouldShow);
              }
            } else {
              chart.setDatasetVisibility(datasetIndex, !clickedVisible);
            }
            chart.update('none');
          },
          visible: chart.isDatasetVisible(datasetIndex),
        } satisfies LegendItemExtended;
      });

    options.onLegendItems?.(items);
  },
};

export function useLegend() {
  const [legendItems, setLegendItem] = useState<LegendItemExtended[]>([]);
  const onLegendItems: PluginOptions['onLegendItems'] = useCallback(
    (items: LegendItemExtended[]) => {
      setLegendItem(items);
    },
    [setLegendItem],
  );
  return {
    legendItems,
    onLegendItems,
  };
}
