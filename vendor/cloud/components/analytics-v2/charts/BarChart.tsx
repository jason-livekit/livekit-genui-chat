'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flip, offset, useFloating } from '@floating-ui/react';
import { colorForTheme, type ChartTwoFaceColorName } from '@repo/bytes-core/colors/two-face-colors';
import { fontFamily } from '@repo/bytes-core/fonts';
import { ScrollArea, ScrollBar, useTheme } from '@repo/bytes-react';
import {
  type ChartDataset,
  type ChartOptions,
  type ChartType,
  type Plugin,
  type TooltipOptions,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { useMeasure } from 'react-use';

import './chartjs-setup';

import type { AnalyticsUnit_Type } from '@/gen/proto/cloud_analytics_pb';
import { readableNumber } from '@/lib/readable-values/readable-numbers';
import { createTooltipLabelAndValueCallback, readableTooltipValue } from './chart-helper';
import {
  barValueLabelPaddingTop,
  lkBarValueLabelPlugin,
} from './chartjs-plugins/bar-value-label-plugin';
import { lkHistogramPlugin } from './chartjs-plugins/histogram-plugin';
import { lkReferenceLinePlugin } from './chartjs-plugins/reference-line-plugin';
import { ReferenceLineLabel, useReferenceLineLayout } from './ReferenceLineLabel';
import { ChartTooltip, type TooltipData } from './ChartTooltip';
import { ChartLegend, htmlLegendPlugin, useLegend } from './HtmlLegend';
import {
  TRACKED_TOOLTIP_OFFSET,
  TRACKED_TOOLTIP_PLACEMENT,
  useCursorTrackedTooltipPosition,
} from './useCursorTrackedTooltipPosition';

export type BarSeries = { label: string; data: number[]; colorName: ChartTwoFaceColorName };

/**
 * Strip below the canvas in scroll mode, so `ScrollArea`'s scrollbar (which overlays the bottom of
 * its root and reserves no gutter) sits clear of the x-axis labels.
 */
const SCROLLBAR_CLEARANCE_PX = 14;

/** Width of the edge fades that signal scrollable content — the app's standard overflow cue. */
const EDGE_FADE_PX = 40;

const VALUE_LABEL_GAP_PX = 12;

/** Mirrors the y axis into React state for the pinned gutter — see `plugins` in {@link BarChart}. */
interface AxisTickSyncOptions {
  enabled: boolean;
  /**
   * Reference line value to mirror alongside the ticks. It's canvas-drawn in fit mode, but the
   * pinned gutter would cover it once the chart scrolls, so it gets a pinned copy like the ticks do.
   */
  reference: { value: number; valueText: string; color: string } | undefined;
}
/** Paints the selected bar group's backdrop — see `highlightIndex` in {@link BarChart}. */
interface HighlightBandOptions {
  /** Bar-group index to highlight, or undefined for none. */
  index?: number;
  /** Fill colour, resolved for the current theme by the caller. */
  color: string;
}
declare module 'chart.js' {
  interface PluginOptionsByType<TType extends ChartType = ChartType> {
    lkAxisTickSync?: Partial<AxisTickSyncOptions>;
    lkHighlightBand?: Partial<HighlightBandOptions>;
  }
}

/**
 * Reusable categorical bar chart (as opposed to `Histogram`, which renders a bucketed time
 * series). Renders one bar-group per label in `labels`, one bar per `series` entry within each
 * group, either side-by-side (`grouped`) or stacked on top of each other (`stacked`).
 */
export function BarChart(props: {
  labels: string[];
  series: BarSeries[];
  mode: 'stacked' | 'grouped';
  height: number;
  unit?: AnalyticsUnit_Type;
  minPxPerBar?: number;
  referenceLine?: { label: string; value: number; color?: ChartTwoFaceColorName };
  /**
   * Draw each bar's value just above it. The value is the stack total on a stacked chart and the
   * tallest overlapping segment on an unstacked one.
   */
  withValueLabels?: boolean;
  /**
   * Called with the clicked bar group's index. Opt-in: without it the chart isn't clickable and the
   * cursor doesn't change, so existing callers behave exactly as before.
   */
  onBarClick?: (index: number) => void;
  /**
   * Bar group to mark as selected, drawn as a band behind its whole column so the group reads
   * as picked even where its bars are too short to carry the emphasis themselves.
   */
  highlightIndex?: number;
}): React.JSX.Element {
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'light' ? 'light' : 'dark';
  const stacked = props.mode === 'stacked';
  const { onBarClick, referenceLine, highlightIndex } = props;
  const showValueLabels = props.withValueLabels === true;
  const referenceColor = colorForTheme(referenceLine?.color ?? 'chartNeutral', theme);
  const { layout: referenceLayout, onLayout: onReferenceLayout } = useReferenceLineLayout();

  const containerRef = useRef<HTMLDivElement>(null);

  // In scroll mode the y axis renders normally in the canvas (chart.js sizes
  // it from the actual tick text, exactly like fit mode), and this plugin
  // mirrors the computed axis — width plus tick labels/positions — into React
  // state so the pinned gutter can paint an identical copy over it while the
  // canvas scrolls away underneath. Registered unconditionally
  // (react-chartjs-2 reads `plugins` only at chart construction) and toggled
  // through its plugin options, so mode flips flow through the normal
  // in-place options update.
  const [pinnedAxis, setPinnedAxis] = useState<{
    width: number;
    ticks: { y: number; label: string }[];
    reference?: { y: number; valueText: string; color: string };
  }>({ width: 0, ticks: [] });
  const pinnedAxisRef = useRef<string>('');
  // Clicking a legend entry toggles that series; cmd/ctrl-click isolates it.
  // Same plumbing as `LineChart` and `Histogram`.
  const { legendItems, onLegendItems } = useLegend();
  const plugins = useMemo(
    () => [
      htmlLegendPlugin,
      lkHistogramPlugin,
      lkBarValueLabelPlugin,
      lkReferenceLinePlugin,
      {
        id: 'lkAxisTickSync',
        afterLayout(chart, _args, options) {
          if (!options.enabled) return;
          const scale = chart.scales.y;
          if (!scale) return;
          const reference = options.reference;
          const next = {
            width: Math.round(scale.width),
            ticks: scale.ticks.map((tick, i) => ({
              y: scale.getPixelForTick(i),
              label: String(tick.label ?? ''),
            })),
            ...(reference === undefined
              ? {}
              : {
                  reference: {
                    y: scale.getPixelForValue(reference.value),
                    valueText: reference.valueText,
                    color: reference.color,
                  },
                }),
          };
          const serialized = JSON.stringify(next);
          if (serialized === pinnedAxisRef.current) return;
          pinnedAxisRef.current = serialized;
          // afterLayout fires inside the chart's render pass — defer the
          // state update out of it.
          requestAnimationFrame(() => setPinnedAxis(next));
        },
      } satisfies Plugin<'bar', AxisTickSyncOptions>,
      {
        id: 'lkHighlightBand',
        // Behind the datasets, so the band backs the bars instead of veiling them.
        beforeDatasetsDraw(chart, _args, options) {
          const { index, color } = options;
          const scale = chart.scales.x;
          if (index === undefined || color === undefined || !scale) return;
          if (index < 0 || index >= scale.ticks.length) return;
          // The band fills the group's whole slot, which is wider than the bars themselves
          // (`categoryPercentage`/`barPercentage` inset them).
          const slotWidth = scale.width / scale.ticks.length;
          const center = scale.getPixelForTick(index);
          const { top, bottom } = chart.chartArea;
          chart.ctx.save();
          chart.ctx.fillStyle = color;
          chart.ctx.fillRect(center - slotWidth / 2, top, slotWidth, bottom - top);
          chart.ctx.restore();
        },
      } satisfies Plugin<'bar', HighlightBandOptions>,
    ],
    [],
  );

  // Scroll mode: measured container width decides between fit-to-width and a
  // wider, scrollable chart body (width 0 before first measure = fit mode).
  // The measure ref is only attached when the caller opts in via
  // `minPxPerBar`, so fit-only charts keep their exact previous behavior.
  // `pinnedAxis.width` is 0 until the first scroll-mode layout reports it, so
  // the threshold ratchets: entering scroll mode grows `innerWidth` by the
  // axis width, which only makes staying in scroll mode more likely — the two
  // modes can't oscillate.
  const [measureRef, { width: outerWidth }] = useMeasure<HTMLDivElement>();
  const innerWidth =
    props.minPxPerBar !== undefined
      ? props.labels.length * props.minPxPerBar + pinnedAxis.width
      : 0;
  const scrolling = outerWidth > 0 && innerWidth > outerWidth;

  // Which edge fades to show — the cue that there's more chart off-screen.
  const [scrollEdges, setScrollEdges] = useState({ atStart: true, atEnd: false });
  const onScrollCapture = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.target;
    if (!(el instanceof HTMLElement)) return;
    setScrollEdges({
      atStart: el.scrollLeft <= 1,
      atEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
    });
  };

  const [tooltipData, setTooltipData] = useState<TooltipData | undefined>(undefined);
  const { tooltipPosition, handleChartPointerMove, setPositionFromChartTooltip } =
    useCursorTrackedTooltipPosition();

  const datasets = useMemo<ChartDataset<'bar', number[]>[]>(() => {
    const bg = colorForTheme('bg1', theme);
    return props.series.map((s) => {
      const hexColor = colorForTheme(s.colorName, theme);
      return {
        label: s.label,
        data: s.data,
        backgroundColor: bg,
        // Tint the hovered bar's body under the dots, same as `Histogram` — the dot pattern alone
        // can't brighten in light mode, where its dots already render at full opacity.
        hoverBackgroundColor: `color-mix(in srgb, rgb(from ${hexColor} r g b), ${bg} 60%)`,
        categoryPercentage: 0.82,
        barPercentage: 0.88,
        maxBarThickness: 80,
        lkHistogram: { hexColor },
        ...(stacked ? { stack: 'stack' } : {}),
      };
    });
  }, [props.series, stacked, theme]);

  const unit = props.unit;

  const externalTooltipHandler: TooltipOptions<'bar'>['external'] = useCallback(
    (context) => {
      const { tooltip } = context;

      if (tooltip.opacity === 0) {
        setTooltipData(undefined);
        return;
      }

      if (tooltip.body && containerRef.current) {
        const titleLines = tooltip.title || [];
        const bodyLines = tooltip.body.map((b, index) => {
          const datasetIndex = tooltip.dataPoints[index]?.datasetIndex ?? index;
          return {
            lines: b.lines,
            // @ts-expect-error lkHistogram is not typed correctly.
            color: String(datasets[datasetIndex]?.lkHistogram?.hexColor || 'black'),
          };
        });

        // Only stacked charts get the extra row: there the bar's height is a sum the reader
        // can't do by eye, while on an unstacked chart it would restate the largest row above it.
        const total =
          showValueLabels && stacked && tooltip.dataPoints.length > 1
            ? tooltip.dataPoints.reduce((sum, point) => {
                const value = point.parsed.y;
                if (typeof value !== 'number' || !Number.isFinite(value)) return sum;
                return sum + value;
              }, 0)
            : undefined;

        setPositionFromChartTooltip(tooltip.caretX, context.chart.chartArea);
        setTooltipData({
          title: titleLines,
          body: bodyLines,
          ...(total === undefined
            ? {}
            : { summary: { label: 'Total', value: readableTooltipValue(total, unit) } }),
          opacity: tooltip.opacity,
        });
      }
    },
    [datasets, setPositionFromChartTooltip, showValueLabels, stacked, unit],
  );

  const chartOptions = useMemo((): ChartOptions<'bar'> => {
    const font = {
      size: 11,
      family: fontFamily.mono?.join(', ') ?? 'sans-serif',
    } as const;
    const gridLineColor = colorForTheme('separator1', theme);

    return {
      animation: false,
      interaction: {
        mode: 'index',
        intersect: false,
      },
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: {
          top: showValueLabels
            ? barValueLabelPaddingTop({ fontSize: font.size, gap: VALUE_LABEL_GAP_PX })
            : 0,
        },
      },
      // `mode: 'index'` above means a click anywhere in a column resolves to
      // that bar group, so the whole column is the target, not just the bars.
      ...(onBarClick !== undefined
        ? {
            onClick: (_event, active) => {
              const index = active[0]?.index;
              if (index !== undefined) onBarClick(index);
            },
            onHover: (event, active) => {
              const canvas = event.native?.target;
              if (canvas instanceof HTMLElement) {
                canvas.style.cursor = active.length > 0 ? 'pointer' : 'default';
              }
            },
          }
        : {}),
      plugins: {
        // The native legend stays off; `htmlLegendPlugin` reads its generated
        // labels and hands them to `ChartLegend` for rendering.
        htmlLegend: { display: true, onLegendItems },
        legend: { display: false },
        lkHistogram: {
          // Categorical (grouped/stacked) axis — gate off the plugin's time-axis-only behaviors.
          alignBarsToIntervalStart: false,
          // Same theme plumbing as the Histogram — the plugin's own defaults are dark-mode
          // values, so light mode needs these passed to get its dot opacity and hover color.
          theme,
          hoverBarBackgroundColor: colorForTheme('bgHistogramHover', theme),
        },
        lkAxisTickSync: {
          enabled: scrolling,
          reference:
            referenceLine === undefined || !scrolling
              ? undefined
              : {
                  value: referenceLine.value,
                  valueText: readableNumber(referenceLine.value, {
                    unit,
                    formatOptions: { unitDisplay: 'short' },
                  }),
                  color: referenceColor,
                },
        },
        lkReferenceLine: {
          enabled: referenceLine !== undefined,
          value: referenceLine?.value ?? 0,
          label: referenceLine?.label ?? '',
          color: referenceColor,
          font,
          formatValue: (value) =>
            readableNumber(value, { unit, formatOptions: { unitDisplay: 'short' } }),
          drawValue: !scrolling,
          onLayout: onReferenceLayout,
        },
        lkHighlightBand: {
          index: highlightIndex,
          color: colorForTheme('bgAccentPrimary1', theme),
        },
        lkBarValueLabel: {
          enabled: showValueLabels,
          gap: VALUE_LABEL_GAP_PX,
          combine: stacked ? 'sum' : 'max',
          color: colorForTheme('fg1', theme),
          font,
          formatValue: (value) =>
            readableNumber(value, { unit, formatOptions: { unitDisplay: 'short' } }),
        },
        tooltip: {
          enabled: false,
          external: externalTooltipHandler,
          callbacks: {
            title: (items) => items[0]?.label ?? '',
            label: createTooltipLabelAndValueCallback(unit),
          },
        },
      },
      scales: {
        x: {
          stacked,
          ticks: {
            maxRotation: 0,
            minRotation: 0,
            padding: 2,
            font: {
              ...font,
              family: fontFamily.sans?.join(', ') ?? 'sans-serif',
            },
          },
          grid: {
            drawOnChartArea: false,
            drawTicks: true,
            tickColor: gridLineColor,
            color: gridLineColor,
          },
          border: {
            display: true,
            color: gridLineColor,
          },
        },
        y: {
          stacked,
          ...(referenceLine !== undefined ? { suggestedMax: referenceLine.value } : {}),
          ticks: {
            callback: (value) =>
              typeof value === 'number'
                ? readableNumber(value, { unit, formatOptions: { unitDisplay: 'short' } })
                : '',
            maxTicksLimit: 6,
            font,
            padding: 6,
          },
          grid: {
            drawTicks: false,
            color: gridLineColor,
          },
          border: {
            display: false,
          },
        },
      },
    };
  }, [
    theme,
    stacked,
    unit,
    externalTooltipHandler,
    scrolling,
    onLegendItems,
    onBarClick,
    referenceLine,
    referenceColor,
    onReferenceLayout,
    highlightIndex,
    showValueLabels,
  ]);

  const {
    refs,
    floatingStyles,
    update: updateTooltip,
  } = useFloating({
    placement: TRACKED_TOOLTIP_PLACEMENT,
    middleware: [
      offset({ mainAxis: TRACKED_TOOLTIP_OFFSET, alignmentAxis: TRACKED_TOOLTIP_OFFSET }),
      flip(),
    ],
  });
  const lastTooltipPosition = useRef<{ x: number; y: number } | undefined>(undefined);
  useEffect(() => {
    if (
      tooltipPosition?.x != lastTooltipPosition.current?.x ||
      tooltipPosition?.y != lastTooltipPosition.current?.y
    ) {
      lastTooltipPosition.current = tooltipPosition;
      updateTooltip();
    }
  }, [tooltipPosition, updateTooltip]);

  const chartBody = (
    <div
      ref={containerRef}
      className="relative"
      style={{ height: props.height, width: scrolling ? innerWidth : undefined }}
      onMouseMove={handleChartPointerMove}
    >
      <Bar
        data={{ labels: props.labels, datasets }}
        options={chartOptions}
        plugins={plugins}
        className="overflow-hidden"
      />
      {/* This is the reference element for the floating tooltip. */}
      <div
        ref={refs.setReference}
        className="absolute size-0"
        style={{
          top: `${tooltipPosition?.y || 0}px`,
          left: `${tooltipPosition?.x || 0}px`,
        }}
      />
      <ChartTooltip data={tooltipData} ref={refs.setFloating} style={floatingStyles} />
    </div>
  );

  return (
    <div>
      <ChartLegend legendItems={legendItems} />
      <div ref={props.minPxPerBar !== undefined ? measureRef : undefined} className="relative">
        {scrolling ? (
          // The shared ScrollArea (same composition as `SectionTable`) draws
          // its scrollbar in the DOM and reveals it on hover, so the chart has
          // a real affordance regardless of Chrome/macOS overlay scrollbars,
          // which hide the native one until a scroll already started.
          <ScrollArea
            style={{ height: props.height + SCROLLBAR_CLEARANCE_PX }}
            onScrollCapture={onScrollCapture}
          >
            {chartBody}
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        ) : (
          chartBody
        )}
        {/* pinned y-axis column — an opaque copy of the canvas's own axis
            (same width, ticks at the same heights), so scrolled bars slide
            under it and the axis reads exactly like fit mode at every scroll
            position; its height stops at the canvas so it never covers the
            scrollbar */}
        {scrolling && pinnedAxis.width > 0 && (
          <div
            className="bg-bg1 pointer-events-none absolute top-0 left-0"
            style={{ width: pinnedAxis.width, height: props.height }}
          >
            {pinnedAxis.ticks.map((tick) => (
              <span
                key={tick.y}
                className="text-fg4 absolute -translate-y-1/2 font-mono text-[11px] leading-none whitespace-nowrap"
                style={{ top: tick.y, right: 6 }}
              >
                {tick.label}
              </span>
            ))}
            {pinnedAxis.reference && (
              <span
                className="bg-bg1 absolute -translate-y-1/2 font-mono text-[11px] leading-none whitespace-nowrap"
                style={{
                  top: pinnedAxis.reference.y,
                  right: 6,
                  color: pinnedAxis.reference.color,
                }}
              >
                {pinnedAxis.reference.valueText}
              </span>
            )}
          </div>
        )}
        {/* Anchored to the container, not the canvas, so scrolling can't carry it out of view. */}
        <ReferenceLineLabel
          label={referenceLine?.label ?? ''}
          color={referenceColor}
          layout={referenceLayout}
        />
        {/* edge fades: the at-a-glance cue that bars continue off-screen, in
            whichever direction is still scrollable */}
        {scrolling && (
          <>
            <div
              className={`from-bg1 pointer-events-none absolute top-0 bg-linear-to-r to-transparent transition-opacity ${
                scrollEdges.atStart ? 'opacity-0' : 'opacity-100'
              }`}
              style={{ left: pinnedAxis.width, width: EDGE_FADE_PX, height: props.height }}
            />
            <div
              className={`from-bg1 pointer-events-none absolute top-0 right-0 bg-linear-to-l to-transparent transition-opacity ${
                scrollEdges.atEnd ? 'opacity-0' : 'opacity-100'
              }`}
              style={{ width: EDGE_FADE_PX, height: props.height }}
            />
          </>
        )}
      </div>
    </div>
  );
}
