'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flip, offset, useFloating } from '@floating-ui/react';
import {
  colorForTheme,
  sequentialChartColorNames,
  type ChartTwoFaceColorName,
} from '@repo/bytes-core/colors/two-face-colors';
import { fontFamily } from '@repo/bytes-core/fonts';
import { cn, useTheme } from '@repo/bytes-react';
import { type ChartDataset, type ChartOptions, type TooltipOptions } from 'chart.js';
import type { AnnotationOptions } from 'chartjs-plugin-annotation';
import zoomPlugin from 'chartjs-plugin-zoom';
import { Bar } from 'react-chartjs-2';

import './chartjs-setup';
import 'chartjs-adapter-dayjs-4/dist/chartjs-adapter-dayjs-4.esm';

import type { Chart } from 'chart.js';

import { AnalyticsUnit_Type, type AnalyticsTimeSeries } from '@/gen/proto/cloud_analytics_pb';
import type { SetTimeRangeCallback } from '@/lib/analytics/analytics-page-state';
import { getChartTimeAxisFormattingOptions } from '@/lib/readable-values/custom-implementations/readable-chart-values';
import { readableNumber } from '@/lib/readable-values/readable-numbers';
import { readableTimestamp } from '@/lib/readable-values/readable-time';
import { durationInMs } from '@/lib/time-utils';
import type { SelectedTimeDomain } from '../time-range/time-domain';

import { createAnnotationsConfig, type AnnotationLabelVisibility } from './chart-annotations';
import {
  brushedXRange,
  brushSelectionRect,
  bucketTimestampAtEvent,
  createTooltipLabelAndValueCallback,
  createTooltipTitleCallback,
  createYTickCallback,
  dragSelectStyle,
  fittedTimeTicks,
  orderSeriesNames,
  readableTooltipValue,
  suggestedLimitsByUnit,
} from './chart-helper';
import { useChartHoverParticipant } from './chart-hover-sync';
import { ChartActionsMenu, type BrushAction } from './ChartActionsMenu';
import { hoverSyncPlugin } from './chartjs-plugins/hover-sync-plugin';
import {
  barValueLabelPaddingTop,
  lkBarValueLabelPlugin,
} from './chartjs-plugins/bar-value-label-plugin';
import { lkHistogramPlugin } from './chartjs-plugins/histogram-plugin';
import { lkReferenceLinePlugin } from './chartjs-plugins/reference-line-plugin';
import { ReferenceLineLabel, useReferenceLineLayout } from './ReferenceLineLabel';
import { ChartTooltip, type TooltipData } from './ChartTooltip';
import { ChartLegend, htmlLegendPlugin, useLegend } from './HtmlLegend';
import { dataPointToXYGap, getTimeLimits } from './time-series-data/helper';
import { useChartActionsMenu } from './useChartActionsMenu';
import {
  TRACKED_TOOLTIP_OFFSET,
  TRACKED_TOOLTIP_PLACEMENT,
  useCursorTrackedTooltipPosition,
} from './useCursorTrackedTooltipPosition';

const VALUE_LABEL_GAP_PX = 12;

const hatchPatterns = new Map<string, CanvasPattern>();

/** Diagonal hatching in `color`, falling back to the flat colour where there is no DOM. */
function hatchPattern(color: string): CanvasPattern | string {
  if (typeof document === 'undefined') return color;
  let pattern = hatchPatterns.get(color);
  if (pattern === undefined) {
    const size = 6;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx === null) return color;
    ctx.strokeStyle = color;
    ctx.beginPath();
    // The two corner stubs join each tile's diagonal to its neighbours'.
    ctx.moveTo(0, size);
    ctx.lineTo(size, 0);
    ctx.moveTo(-1, 1);
    ctx.lineTo(1, -1);
    ctx.moveTo(size - 1, size + 1);
    ctx.lineTo(size + 1, size - 1);
    ctx.stroke();
    pattern = ctx.createPattern(canvas, 'repeat') ?? undefined;
    if (pattern === undefined) return color;
    hatchPatterns.set(color, pattern);
  }
  return pattern;
}

export function Histogram(props: {
  width: number;
  height: number | undefined;
  timeSeries: AnalyticsTimeSeries;
  timeDomain: SelectedTimeDomain | undefined;
  /** Annotation labels show by default; pass `hover` for charts expecting many markers at once. */
  annotationLabels?: AnnotationLabelVisibility;
  maxSummaryValue?: number;
  /**
   * Soft floor for the y-axis maximum. The axis spans at least up to this value even when the data
   * (or empty series) would otherwise scale smaller; it still grows past it when values exceed it.
   * Overrides the unit-derived `suggestedMax`.
   */
  suggestedYMax?: number;
  withLeftGapFiller?: boolean;
  moreDataExpected?: boolean;
  stacked?: boolean;
  withScales?: boolean;
  withLegend?: boolean;
  /**
   * Rendered at the start of the legend row — for a control the tile wants on the same line as the
   * legend (e.g. the Model Usage metric picker). Shows even while the legend has no items.
   */
  legendPrefix?: React.ReactNode;
  withZoom?: boolean;
  referenceLine?: { label: string; value: number; color?: ChartTwoFaceColorName };
  /**
   * Draw each bar's value just above it. The value is the stack total on a stacked chart and the
   * tallest overlapping segment on an unstacked one.
   */
  withValueLabels?: boolean;
  /**
   * Extra actions a brush can take besides zooming. When set, a finished brush no longer zooms
   * right away: the selection stays on screen and a menu opens offering "Zoom to selection" (when
   * `onTimeRangeChange` is set) plus these entries. For charts whose brush can also open a
   * drill-down. Unset, a brush zooms immediately, exactly as before.
   */
  brushActions?: BrushAction[];
  onTimeRangeChange?: SetTimeRangeCallback;
  /**
   * Click handler fired for any click inside a bar's X column (not only on the colored segment).
   * Receives the data point's timestamp in ms — the same `x` value the bar was rendered at — and,
   * when the click landed on one series' segment, that series' name, so a caller can scope the
   * click to the clicked stack slice. When set, the chart adopts a `cursor: pointer` so the
   * affordance is visible.
   *
   * Optional: only callers that need click behavior wire this up.
   */
  onBarClick?: (timestampMs: number, seriesName?: string) => void;
  /**
   * Series names (matching `metadata` keys), back-to-front — later entries draw (stack) on top of
   * earlier ones. Series not listed keep their original relative order.
   */
  seriesOrder?: string[];
  /**
   * Legend entries in this order, by series name. Without it the legend follows `seriesOrder` —
   * the stack's bottom-up order, which is not always the order the entries read best in.
   */
  legendOrder?: string[];
  /**
   * Fix the y axis to this many pixels instead of sizing it to its own labels. Only for a chart
   * that something outside the plot must align to — the deploys lane insets itself by this same
   * width to land its pills on the plot. Everything else takes the self-sized axis.
   */
  yAxisWidth?: number;
  /** Fixes a colour per series name, over the rotating palette and the `error`-in-the-name rule. */
  colorNameBySeries?: Record<string, ChartTwoFaceColorName>;
  /**
   * Leave a series out of the tooltip where it has no value, instead of listing it as "—". For a
   * count chart, where a series without a value in a bucket simply has nothing there.
   */
  tooltipEmptySeriesHidden?: boolean;
  /**
   * Time before this instant holds no data and never will, e.g. past a retention period. The part of
   * the plot before it is hatched, with `label` at its edge.
   */
  unavailableBefore?: { timestampMs: number; label: string };
}) {
  const stacked = props.stacked ?? true;
  const displayTicks = props.withScales ?? true;
  const yAxisWidth = props.yAxisWidth;
  const showValueLabels = props.withValueLabels === true;
  const referenceLine = props.referenceLine;
  const { layout: referenceLayout, onLayout: onReferenceLayout } = useReferenceLineLayout();
  const suggestedMax =
    referenceLine === undefined
      ? props.suggestedYMax
      : Math.max(props.suggestedYMax ?? 0, referenceLine.value);
  const dataPoints = useMemo(() => {
    return props.timeSeries.dataPoints ?? [];
  }, [props.timeSeries.dataPoints]);

  const selectedTimeDomain = useMemo(() => {
    if (props.timeDomain === undefined) {
      const timeLimits = getTimeLimits(dataPoints);
      return [timeLimits.min, timeLimits.max] as const;
    } else {
      return props.timeDomain;
    }
  }, [dataPoints, props.timeDomain]);

  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'light' ? 'light' : 'dark';
  const referenceColor = colorForTheme(referenceLine?.color ?? 'chartNeutral', theme);
  const { datasets, unitType } = useMemo<{
    datasets: ChartDataset<'bar', { x: number; y: number | null }[]>[];
    unitType: AnalyticsUnit_Type | undefined;
  }>(() => {
    const metadata = props.timeSeries.metadata;
    const datasetsInfo: {
      label: string;
      unit: AnalyticsUnit_Type;
      hexColor: string;
      isErrorDataset: boolean;
    }[] = [];
    if (metadata) {
      let errorDatasets = 0;
      orderSeriesNames(Object.keys(metadata), props.seriesOrder).forEach((datasetName, index) => {
        const seriesMetadata = metadata[datasetName];
        const isErrorDataset = datasetName.toLowerCase().includes('error');
        if (isErrorDataset) {
          errorDatasets += 1;
        }
        const color =
          props.colorNameBySeries?.[datasetName] ??
          (isErrorDataset
            ? 'chartSerious'
            : (sequentialChartColorNames[
                (index - errorDatasets) % sequentialChartColorNames.length
              ] ?? 'chart1'));

        const hexColor = colorForTheme(color, theme);

        datasetsInfo.push({
          label: datasetName,
          unit: seriesMetadata?.unit?.type ?? AnalyticsUnit_Type.Quantity,
          hexColor: hexColor,
          isErrorDataset,
        });
      });
    }
    const bg = colorForTheme('bg1', theme);
    const datasets = datasetsInfo.map(({ label, hexColor, isErrorDataset }) => {
      const accessor = dataPointToXYGap(label);
      const data = dataPoints.map((row) => accessor(row)).filter((p) => p !== undefined);
      return {
        label,
        // parsing: false as const,
        data: data,
        barPercentage: 1,
        categoryPercentage: 1,
        // Transparency is not a viable option for us since the background lines would be visible.
        backgroundColor: bg,
        hoverBackgroundColor: `color-mix(in srgb, rgb(from ${hexColor} r g b), ${bg} 60%)`,
        minBarLength: isErrorDataset ? 0 : undefined,
        lkHistogram: {
          hexColor: hexColor,
        },
      };
    });

    const unitType = datasetsInfo[0]?.unit;

    return { datasets, unitType };
  }, [dataPoints, props.timeSeries.metadata, theme, props.seriesOrder, props.colorNameBySeries]);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltipData, setTooltipData] = useState<TooltipData | undefined>(undefined);

  // The menu a finished brush opens — see `useChartActionsMenu`.
  const chartMenu = useChartActionsMenu();
  const hasBrushActions = props.brushActions !== undefined && props.brushActions.length > 0;
  // The zoom plugin reports a finished brush without its pointer event, so the wrapper's own
  // mousemove keeps the latest position — where the drag was released, and the menu opens.
  const lastPointerPos = useRef<{ x: number; y: number } | undefined>(undefined);
  // The open menu is anchored in pixels. Anything that moves the plot under it (new data, a new
  // domain, a resize) makes those pixels stale, so close it instead. The effect depends on the
  // stable `dismiss`, not `chartMenu`: the menu object's identity changes when the menu opens,
  // and depending on it would dismiss the menu on the very render that opened it.
  const dismissMenu = chartMenu.dismiss;
  useEffect(() => {
    dismissMenu();
  }, [props.timeSeries, props.timeDomain, props.width, props.height, dismissMenu]);

  const onTimeRangeChangeProp = props.onTimeRangeChange;
  /** The zoom half of a brush: hand the range to the page time range. */
  const applyBrushedTimeRange = useCallback(
    (startMs: number, endMs: number) => {
      onTimeRangeChangeProp?.(
        { range: 'absolute', start: Math.round(startMs), end: Math.round(endMs) },
        true,
      );
    },
    [onTimeRangeChangeProp],
  );

  /**
   * The brush menu's pinned, unlabelled section: `BrushAction`s curried with the finished range,
   * plus "Zoom to selection" when the page can act on it.
   */
  function rangeActionsFor(
    startMs: number,
    endMs: number,
  ): { label: string; onSelect: () => void }[] {
    return [
      ...(props.onTimeRangeChange !== undefined
        ? [{ label: 'Zoom to selection', onSelect: () => applyBrushedTimeRange(startMs, endMs) }]
        : []),
      ...(props.brushActions ?? []).map((action) => ({
        label: action.label,
        onSelect: () => action.onSelect(startMs, endMs),
      })),
    ];
  }

  // ---- Hover sync: publish this chart's hovered instant, repaint on a neighbour's.

  const chartRef = useRef<Chart<'bar', { x: number; y: number | null }[]> | null>(null);
  const {
    enabled: syncEnabled,
    externalHoverTimeMs,
    publishHoverTime,
    clearHoverTime,
    handleMarkerHover,
  } = useChartHoverParticipant({
    label: 'Histogram',
    chart: () => chartRef.current,
    container: containerRef,
    restingLabelDisplay: props.annotationLabels !== 'hover',
  });

  // ---- Layout

  const { tooltipPosition, handleChartPointerMove, setPositionFromChartTooltip } =
    useCursorTrackedTooltipPosition();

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
            color: datasets[datasetIndex]?.lkHistogram.hexColor || 'black',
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
            : { summary: { label: 'Total', value: readableTooltipValue(total, unitType) } }),
          opacity: tooltip.opacity,
        });
      }
    },
    [datasets, setPositionFromChartTooltip, showValueLabels, stacked, unitType],
  );

  const { legendItems, onLegendItems } = useLegend();

  // Click-to-seek wiring. Pulled into a stable callback so the chart options
  // memo doesn't churn every render.
  const onBarClickProp = props.onBarClick;
  const handleChartClick: NonNullable<ChartOptions<'bar'>['onClick']> = useCallback(
    (event, _elements, chart) => {
      if (onBarClickProp === undefined) return;
      if (event.native === null || event.native === undefined) return;
      const timestampMs = bucketTimestampAtEvent(chart, event.native);
      if (timestampMs === undefined) return;
      // The exact segment under the pointer, when the click landed on one —
      // `bucketTimestampAtEvent` still supplies the bucket for clicks in the column's empty
      // space.
      const segment = chart.getElementsAtEventForMode(
        event.native,
        'nearest',
        { intersect: true },
        false,
      )[0];
      const seriesName =
        segment === undefined ? undefined : chart.data.datasets[segment.datasetIndex]?.label;
      onBarClickProp(timestampMs, seriesName);
    },
    [onBarClickProp],
  );

  const chartOptions = useMemo((): ChartOptions<'bar'> => {
    const font = {
      size: 11,
      family: fontFamily.mono?.join(', ') ?? 'sans-serif',
    } as const;
    const gridLineColor = colorForTheme('separator1', theme);

    const [startTs, endTs] = selectedTimeDomain;
    const timeAxisFormatOptions = getChartTimeAxisFormattingOptions(startTs, endTs);

    const unavailableBefore = props.unavailableBefore;
    const unavailable: AnnotationOptions<'box'> | undefined =
      unavailableBefore !== undefined && unavailableBefore.timestampMs > startTs
        ? {
            type: 'box',
            // No xMin: the box starts at the left edge of the plot.
            xMax: Math.min(unavailableBefore.timestampMs, endTs),
            backgroundColor: hatchPattern(colorForTheme('fg4', theme)),
            borderWidth: 0,
            drawTime: 'beforeDatasetsDraw',
            label: {
              display: true,
              content: unavailableBefore.label,
              position: { x: 'end', y: 'start' },
              color: colorForTheme('fg3', theme),
              font: { size: 10, family: font.family },
              padding: 2,
            },
          }
        : undefined;

    // Get bucket size from time series data, default to 1 hour if not specified
    const bucketSizeMs = props.timeSeries.bucketSizeSeconds
      ? durationInMs({ seconds: props.timeSeries.bucketSizeSeconds })
      : undefined;

    // Charts given an explicit domain share one page-wide tick grid, thinned to this chart's
    // width — so a spike reads at the same x across stacked charts. Auto ticks would re-derive
    // a grid per chart from its own width.
    const sharedTicks = fittedTimeTicks(props.timeDomain, props.width);

    return {
      elements: {
        bar: {},
      },
      animation: false,
      layout: {
        autoPadding: false,
        padding: {
          right: 0,
          bottom: 2,
          left: 0,
          top: showValueLabels
            ? barValueLabelPaddingTop({ fontSize: font.size, gap: VALUE_LABEL_GAP_PX })
            : 0,
        },
      },
      interaction: {
        mode: 'x',
        intersect: false,
      },
      onClick: onBarClickProp === undefined ? undefined : handleChartClick,
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        htmlLegend: {
          display: props.withLegend === true,
          onLegendItems,
          order: props.legendOrder,
        },
        lkHistogram: {
          hoverBarBackgroundColor: colorForTheme('bgHistogramHover', theme),
          theme,
        },
        lkBarValueLabel: {
          enabled: showValueLabels,
          gap: VALUE_LABEL_GAP_PX,
          combine: stacked ? 'sum' : 'max',
          color: colorForTheme('fg1', theme),
          font,
          formatValue: (value) =>
            readableNumber(value, { unit: unitType, formatOptions: { unitDisplay: 'short' } }),
        },
        lkReferenceLine: {
          enabled: referenceLine !== undefined,
          value: referenceLine?.value ?? 0,
          label: referenceLine?.label ?? '',
          color: referenceColor,
          font,
          formatValue: (value) =>
            readableNumber(value, { unit: unitType, formatOptions: { unitDisplay: 'short' } }),
          onLayout: onReferenceLayout,
        },
        hoverSync: {
          enabled: syncEnabled,
          // Read through a ref at draw time — the value moves per mousemove, and options that
          // change would force a chart update per frame.
          getTimeMs: () => externalHoverTimeMs.current,
          color: colorForTheme('fg4', theme),
        },
        legend: {
          display: false,
        },
        tooltip: {
          enabled: false,
          external: externalTooltipHandler,
          filter: props.tooltipEmptySeriesHidden ? (item) => item.parsed.y !== null : undefined,
          callbacks: {
            title: createTooltipTitleCallback(bucketSizeMs),
            label: createTooltipLabelAndValueCallback(unitType),
          },
        },
        zoom: {
          zoom: {
            drag: {
              enabled: props.withZoom,
              drawTime: 'afterDraw',
              threshold: 5,
              ...dragSelectStyle(theme),
            },
            mode: 'x',
            onZoomComplete: ({ chart }) => {
              // Undefined marks resetZoom's re-entrant call — returning is what stops recursion.
              const range = brushedXRange(chart);
              if (range === undefined) return;
              const rect = brushSelectionRect(chart, range.startMs, range.endMs);
              const anchor = lastPointerPos.current ?? {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height,
              };
              const opened = chartMenu.handleBrushFinished({
                startMs: range.startMs,
                endMs: range.endMs,
                overlayRect: rect,
                anchor,
                hasBrushActions,
              });
              if (opened) {
                // The plot stays put until the user picks an action from the menu.
                chart.resetZoom('none');
                return;
              }
              applyBrushedTimeRange(range.startMs, range.endMs);
            },
          },
        },
        annotation: {
          common: {
            // The bars themselves are painted by `lkHistogramPlugin` in `afterDatasetsDraw`, which
            // runs after the globally-registered annotation plugin's same hook — `afterDraw` is
            // what keeps a deploy marker on top of the data it annotates.
            drawTime: 'afterDraw',
          },
          annotations: {
            ...createAnnotationsConfig(
              props.timeSeries.annotations,
              props.width,
              selectedTimeDomain,
              {
                labelColor: colorForTheme('bg1', theme),
                labelVisibility: props.annotationLabels,
                onMarkerHover: handleMarkerHover,
              },
            ),
            ...(unavailable === undefined ? {} : { unavailable }),
          },
        },
      },
      scales: {
        // TIME AXIS
        x: {
          type: 'time',
          display: displayTicks,
          min: selectedTimeDomain[0],
          /**
           * Bar gap/offset problem: The combination of `offset: true` and `max` is not working as
           * expected and leaves a gap of one bar at the end of the chart.
           *
           * The solution is to use `offset: true` and subtract one bar width (`bucketSizeMs`) from
           * `max`.
           */
          max: selectedTimeDomain[1],
          // max:
          //   bucketSizeMs === undefined
          //     ? selectedTimeDomain[1]
          //     : selectedTimeDomain[1] - bucketSizeMs / 2,
          offset: false,
          afterBuildTicks:
            sharedTicks === undefined
              ? undefined
              : (axis) => {
                  axis.ticks = sharedTicks.map((value) => ({ value }));
                },
          ticks: {
            source: dataPoints.length > 5 ? 'data' : 'auto',
            // The shared grid is already thinned to this width; autoSkip would break the
            // cross-chart alignment it exists for.
            autoSkip: sharedTicks === undefined,
            align: 'center', // how the tick label is aligned to the tick stroke.
            includeBounds: false,
            // labelOffset: 0,
            callback: function (value) {
              return typeof value === 'number'
                ? readableTimestamp(value, { formatOptions: timeAxisFormatOptions })
                : '';
            },
            maxTicksLimit: Math.min(Math.round(props.width / 150), 5),
            maxRotation: 0,
            minRotation: 0,
            padding: 2,
            font: {
              ...font,
              family: fontFamily.sans?.join(', ') ?? 'sans-serif',
            },
          },
          stacked,
          grid: {
            drawOnChartArea: false,
            offset: false, // If true, grid lines will be shifted to be between labels.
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
          display: displayTicks,
          stacked,
          ...suggestedLimitsByUnit(unitType),
          ...(suggestedMax !== undefined ? { suggestedMax } : {}),
          // Forced only for a chart the deploys lane sits under — see `yAxisWidth`.
          afterFit: yAxisWidth === undefined ? undefined : (scale) => (scale.width = yAxisWidth),
          ticks: {
            callback: createYTickCallback(unitType),
            maxTicksLimit: 6,
            font: font,
            padding: 6,
          },
          grid: {
            drawTicks: false,
            color: gridLineColor,
          },
          border: {
            display: false,
            color: gridLineColor,
          },
        },
      },
    };
  }, [
    theme,
    selectedTimeDomain,
    props,
    hasBrushActions,
    applyBrushedTimeRange,
    onLegendItems,
    externalTooltipHandler,
    unitType,
    displayTicks,
    dataPoints.length,
    stacked,
    onBarClickProp,
    handleChartClick,
    handleMarkerHover,
    yAxisWidth,
    showValueLabels,
    referenceLine,
    suggestedMax,
    referenceColor,
    onReferenceLayout,
    syncEnabled,
    chartMenu,
  ]);

  const plugins = useMemo(() => {
    const pluginList = [
      lkHistogramPlugin,
      lkBarValueLabelPlugin,
      lkReferenceLinePlugin,
      htmlLegendPlugin,
      hoverSyncPlugin,
      // debugChartPlugin,
    ];
    if (props.withZoom) {
      pluginList.push(zoomPlugin);
    }
    return pluginList;
  }, [props.withZoom]);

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

  return (
    <div
      ref={containerRef}
      className="grid h-full max-w-full grid-rows-[minmax(0px,min-content)_minmax(0px,1fr)]"
      style={{ height: props.height }}
    >
      {props.legendPrefix !== undefined ? (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          {props.legendPrefix}
          {props.withLegend && <ChartLegend legendItems={legendItems} className="mb-0" />}
        </div>
      ) : (
        props.withLegend && <ChartLegend legendItems={legendItems} />
      )}
      <div className="relative row-start-2 grow">
        <div
          className={cn('relative h-full', props.withZoom && 'cursor-crosshair')}
          style={{ width: props.width }}
          onMouseMove={(event) => {
            handleChartPointerMove(event);
            publishHoverTime(event);
            if (hasBrushActions) {
              const bounds = event.currentTarget.getBoundingClientRect();
              lastPointerPos.current = {
                x: event.clientX - bounds.left,
                y: event.clientY - bounds.top,
              };
            }
          }}
          onMouseLeave={() => {
            clearHoverTime();
          }}
        >
          <Bar
            ref={chartRef}
            data={{ datasets }}
            options={chartOptions}
            plugins={plugins}
            className={
              onBarClickProp === undefined ? 'overflow-hidden' : 'cursor-pointer overflow-hidden'
            }
          />
          <ReferenceLineLabel
            label={referenceLine?.label ?? ''}
            color={referenceColor}
            layout={referenceLayout}
          />
          {chartMenu.menuState !== undefined && (
            <ChartActionsMenu
              anchor={chartMenu.menuState.anchor}
              overlayRect={chartMenu.menuState.overlayRect}
              actions={rangeActionsFor(chartMenu.menuState.startMs, chartMenu.menuState.endMs)}
              onDismiss={chartMenu.dismiss}
            />
          )}
        </div>
        {/* This is the reference element for the floating tooltip. */}
        <div
          ref={refs.setReference}
          className="absolute size-0"
          style={{
            top: `${tooltipPosition?.y || 0}px`,
            left: `${tooltipPosition?.x || 0}px`,
          }}
        />
      </div>

      <ChartTooltip data={tooltipData} ref={refs.setFloating} style={floatingStyles} />
    </div>
  );
}
