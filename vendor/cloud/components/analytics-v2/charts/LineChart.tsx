'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flip, offset, useFloating } from '@floating-ui/react';
import {
  colorForTheme,
  sequentialChartColorNames,
  type AllTwoFaceColorNames,
  type ChartTwoFaceColorName,
} from '@repo/bytes-core/colors/two-face-colors';
import { fontFamily } from '@repo/bytes-core/fonts';
import { cn, useTheme } from '@repo/bytes-react';
import { Chart, Filler, type ChartDataset, type ChartOptions, type TooltipOptions } from 'chart.js';
import zoomPlugin from 'chartjs-plugin-zoom';
import { Line } from 'react-chartjs-2';

import './chartjs-setup';

import { createAnnotationsConfig, type AnnotationLabelVisibility } from './chart-annotations';
import { useChartHoverParticipant } from './chart-hover-sync';
import { crosshairPlugin } from './chartjs-plugins/crosshair-plugin';
import { lkReferenceLinePlugin } from './chartjs-plugins/reference-line-plugin';
import {
  ReferenceLineLabel,
  useReferenceLineLayout,
  type ReferenceLabelPosition,
} from './ReferenceLineLabel';
import { hoverSyncPlugin } from './chartjs-plugins/hover-sync-plugin';
import { leftGapFillerPlugin } from './chartjs-plugins/left-gap-filler-plugin';
import { patternFillPlugin } from './chartjs-plugins/pattern-fill-plugin';
import { steppedColumnHighlightPlugin } from './chartjs-plugins/stepped-column-highlight-plugin';
import { steppedEdgeExtensionPlugin } from './chartjs-plugins/stepped-edge-extension-plugin';

import './chartjs-plugins/bucket-interaction-mode';
import './chartjs-plugins/stepped-interaction-mode';

import { PulsingOverlay, useLastPointMarkers } from './pulsing-overlay/PulsingOverlay';

import 'chartjs-adapter-dayjs-4/dist/chartjs-adapter-dayjs-4.esm';

import { timestampMs } from '@bufbuild/protobuf/wkt';

import type {
  AnalyticsTimeSeries,
  AnalyticsTimeSeries_DataPoint,
  AnalyticsUnit_Type,
} from '@/gen/proto/cloud_analytics_pb';
import type { SetTimeRangeCallback } from '@/lib/analytics/analytics-page-state';
import { getChartTimeAxisFormattingOptions } from '@/lib/readable-values/custom-implementations/readable-chart-values';
import { readableNumber } from '@/lib/readable-values/readable-numbers';
import { readableTimestamp } from '@/lib/readable-values/readable-time';
import { durationInMs } from '@/lib/time-utils';
import type { SelectedTimeDomain } from '../time-range/time-domain';
import {
  brushedXRange,
  brushSelectionRect,
  bucketTimestampAtEvent,
  createTooltipLabelAndValueCallback,
  createTooltipTitleCallback,
  createYTickCallback,
  dragSelectStyle,
  fadeStroke,
  fittedTimeTicks,
  getBucketWidthMs,
  orderSeriesNames,
  percentileSeriesColor,
} from './chart-helper';
import { ChartActionsMenu, type BrushAction } from './ChartActionsMenu';
import { ChartTooltip, type TooltipData } from './ChartTooltip';
import { ChartLegend, htmlLegendPlugin, useLegend, type LegendItemExtended } from './HtmlLegend';
import { dataPointToXY, dataPointToXYGap, getTimeLimits } from './time-series-data/helper';
import { useChartActionsMenu } from './useChartActionsMenu';
import {
  TRACKED_TOOLTIP_OFFSET,
  TRACKED_TOOLTIP_PLACEMENT,
  useCursorTrackedTooltipPosition,
} from './useCursorTrackedTooltipPosition';

/** Extra padding so hover points at chart edges are not clipped by the canvas boundary. */
const MAX_POINT_RADIUS = 5;

/**
 * The plot's horizontal breathing room, so a point at either end of the domain is not clipped by
 * the canvas edge. Exported because anything aligning to the drawn plot — the deploys lane —
 * must inset by this on top of the y-axis width. `Histogram` draws bars, which cannot overhang,
 * so it reserves nothing.
 */
export const LINE_PLOT_PADDING_PX = 12;

export function LineChart(props: {
  width: number;
  height: number | undefined;
  timeSeries: AnalyticsTimeSeries;
  timeDomain: SelectedTimeDomain | undefined;
  /** Annotation labels show by default; pass `hover` for charts expecting many markers at once. */
  annotationLabels?: AnnotationLabelVisibility;
  maxSummaryValue?: number;
  onTimeRangeChange?: SetTimeRangeCallback;
  withLeftGapFiller?: boolean;
  withMoreDataIndicator?: boolean;
  withScales?: boolean;
  yMaxTicks?: number;
  withLegend?: boolean;
  /**
   * Rendered at the start of the legend row — for a control the tile wants on the same line as the
   * legend (e.g. the Model Usage metric picker). Shows even while the legend has no items.
   */
  legendPrefix?: React.ReactNode;
  withCrosshair?: boolean;
  /**
   * For series that each cover their own stretch of the axis rather than sharing one bucket grid —
   * the comparison drawer's before/after pair, where each line stops where the other starts.
   *
   * Keeps one entry per bucket, with a gap where a series has no value, instead of dropping the
   * empty buckets. A hover pairs the datasets by array index, and dropping buckets compacts each
   * series to its own length — bucket 3 of one series then reads against a different instant on
   * another. With the gaps held open, index 3 is the same bucket for every series, so one hover
   * reports all of them. The lines still break at their gaps rather than spanning them.
   */
  disjointSeries?: boolean;
  withZoom?: boolean;
  /**
   * Extra actions a brush can take besides zooming. When set, a finished brush no longer zooms
   * right away: the selection stays on screen and a menu opens offering "Zoom to selection" (when
   * `onTimeRangeChange` is set) plus these entries. For charts whose brush can also open a
   * drill-down. Unset, a brush zooms immediately, exactly as before.
   */
  brushActions?: BrushAction[];
  /**
   * Click handler fired for a click anywhere in a bucket's X column, with the bucket's timestamp in
   * ms — the same `x` its points render at. A drag that brushed (past the zoom plugin's own 5px
   * threshold) never also fires this.
   */
  onPointClick?: (timestampMs: number) => void;
  /**
   * Snap zoom selection to nearest data points. Set to a number to only snap when there are at
   * least that many data points.
   */
  snapToDataPoint?: boolean | number;
  /** Remove layout padding and clip space for compact/sparkline usage. */
  compact?: boolean;
  /**
   * Draw every series in this colour instead of the rotating chart palette. For a chart that
   * belongs to something already wearing a hue — one agent's sparkline in a metric's own colour —
   * where the palette's next entry would say nothing.
   */
  colorName?: ChartTwoFaceColorName;
  colorNameBySeries?: Record<string, ChartTwoFaceColorName>;
  /**
   * Series names (matching `metadata` keys), back-to-front — later entries draw on top of earlier
   * ones. Series not listed are drawn last (on top), alphabetically among themselves.
   */
  seriesOrder?: string[];
  hiddenSeries?: string[];
  /**
   * When set, every other series draws at 10% opacity — the plot counterpart of hovering a series
   * summary. Hidden series stay hidden.
   */
  highlightedSeries?: string;
  header?: (legendItems: LegendItemExtended[]) => React.ReactNode;
  onToggleSeries?: (label: string, isolate: boolean) => void;
  /**
   * Soft floor for the y-axis maximum. The axis spans at least up to this value even when the data
   * (or empty series) would otherwise scale smaller; it still grows past it when values exceed it.
   * Overrides `maxSummaryValue`.
   */
  suggestedYMax?: number;
  /**
   * Step interpolation between points, mirroring Chart.js's `stepped` dataset option. Default:
   * `false` (straight-line interpolation).
   *
   * - `'before'` / `true` — step at the point, then hold flat until the next.
   * - `'after'` — hold flat, then step at the next point ("as of" semantics).
   * - `'middle'` — step at the midpoint between points.
   */
  stepped?: boolean | 'before' | 'after' | 'middle';
  /**
   * Series names (matching `metadata` keys) that should render the dot-grid area fill. When
   * omitted, the fill is applied only to single-series charts (the default). Use this to fill one
   * line in a multi-series chart, e.g. `fillSeries={['Total sessions']}`.
   */
  fillSeries?: string[];
  /**
   * Fix the y axis to this many pixels instead of sizing it to its own labels. Only for a chart
   * that something outside the plot must align to — the deploys lane insets itself by this same
   * width to land its pills on the plot. Everything else takes the self-sized axis.
   */
  yAxisWidth?: number;
  referenceLine?: {
    label: string;
    value: number;
    color?: AllTwoFaceColorNames;
    /** `above` rests the name on the line so the line runs the full width. Defaults to `end`. */
    labelPosition?: ReferenceLabelPosition;
    lineWidth?: number;
    lineDash?: number[];
  };
}) {
  const displayTicks = props.withScales ?? true;
  const yMaxTicks = props.yMaxTicks ?? 6;
  const yAxisWidth = props.yAxisWidth;
  // A stable boolean the options memo can depend on without rebuilding on the inline `header`
  // function's changing identity.
  const hasHeader = props.header !== undefined;
  const referenceLine = props.referenceLine;
  const { layout: referenceLayout, onLayout: onReferenceLayout } = useReferenceLineLayout();
  // Stepped charts swap the single-point hover marker + crosshair for a whole-column highlight.
  const isStepped = props.stepped != null && props.stepped !== false;
  const dataPoints = useMemo(() => {
    return props.timeSeries.dataPoints ?? [];
  }, [props.timeSeries.dataPoints]);

  const selectedTimeDomain = useMemo(() => {
    if (props.timeDomain !== undefined) {
      return props.timeDomain;
    }
    const timeLimits = getTimeLimits(dataPoints);
    if (!isStepped) {
      return [timeLimits.min, timeLimits.max] as const;
    }
    // Give the final bucket room to render flat instead of ending on a bare riser
    const bucketWidthMs = getBucketWidthMs(props.timeSeries.bucketSizeSeconds, dataPoints);
    return [timeLimits.min, timeLimits.max + bucketWidthMs] as const;
  }, [dataPoints, props.timeDomain, isStepped, props.timeSeries.bucketSizeSeconds]);

  const filteredDataPoints = useMemo(() => {
    const [startTs, endTs] = selectedTimeDomain;
    return dataPoints.filter((dp) => {
      if (dp.timestamp === undefined) {
        return false;
      }
      const ms = timestampMs(dp.timestamp);
      return ms >= startTs && ms <= endTs;
    });
  }, [dataPoints, selectedTimeDomain]);

  const unitType = Object.entries(props.timeSeries.metadata ?? {}).reduce<
    AnalyticsUnit_Type | undefined
  >((acc, [, value], _index, all) => {
    if (value.unit !== undefined) {
      if (acc !== undefined && acc !== value.unit.type) {
        const debugInfo = all.map(([datasetName, metadata]) => {
          return { datasetName: datasetName, unitType: metadata.unit?.type };
        });
        console.warn(
          `Unit type mismatch. Datasets in the graph should have the same unit type. Got:`,
          debugInfo,
        );
      }
      return value.unit.type;
    }
    return acc;
  }, undefined);

  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'light' ? 'light' : 'dark';
  const referenceColor = colorForTheme(referenceLine?.color ?? 'chartNeutral', theme);

  const { datasets } = useMemo<{
    datasets: ChartDataset<'line', { x: number; y: number | null }[]>[];
  }>(() => {
    const metadata = props.timeSeries.metadata;
    const datasetsInfo: { label: string; hexColor: string; colorName: ChartTwoFaceColorName }[] =
      [];

    if (metadata && Object.keys(metadata).length > 0) {
      let errorDatasets = 0;
      let fixedColorDatasets = 0;
      const alphabeticalNames = Object.keys(metadata).sort((a, b) => a.localeCompare(b));
      orderSeriesNames(alphabeticalNames, props.seriesOrder).forEach((datasetName, index) => {
        const isErrorDataset = datasetName.toLowerCase().includes('error');
        if (isErrorDataset) {
          errorDatasets += 1;
        }
        const fixedColor = percentileSeriesColor(datasetName);
        if (fixedColor !== undefined) {
          fixedColorDatasets += 1;
        }
        const color: ChartTwoFaceColorName = isErrorDataset
          ? 'chartSerious'
          : (props.colorNameBySeries?.[datasetName] ??
            props.colorName ??
            fixedColor ??
            sequentialChartColorNames[
              (index - errorDatasets - fixedColorDatasets) % sequentialChartColorNames.length
            ] ??
            'chart1');

        const hexColor = colorForTheme(color, theme);

        datasetsInfo.push({
          label: datasetName,
          hexColor: hexColor,
          colorName: color,
        });
      });
    } else {
      // Single dataset case
      const color: ChartTwoFaceColorName = props.colorName ?? 'chart1';
      const hexColor = colorForTheme(color, theme);
      datasetsInfo.push({
        label: 'Value',
        hexColor: hexColor,
        colorName: color,
      });
    }

    const datasets = datasetsInfo.map(({ label, hexColor, colorName }) => {
      // Disjoint series hold their empty buckets open, so every series' index 3 is bucket 3 and a
      // hover can still pair them — see `disjointSeries`.
      const accessor =
        props.disjointSeries === true ? dataPointToXYGap(label) : dataPointToXY(label);
      const isSingleDataset = datasetsInfo.length === 1;

      const data = filteredDataPoints.map((row) => accessor(row)).filter((p) => p !== undefined);
      /**
       * The data set has only one data point. This is a special case where we want to render at
       * least the point. Normally we don't render the points but only the line between points.
       */
      const isSinglePoint = filteredDataPoints.length === 1;

      // Fill defaults to single-series charts unless `fillSeries` names specific series.
      const isFilled = props.fillSeries ? props.fillSeries.includes(label) : isSingleDataset;
      const dimmed = props.highlightedSeries !== undefined && props.highlightedSeries !== label;
      const stroke = dimmed ? fadeStroke(hexColor) : hexColor;

      return {
        label,
        parsing: false as const,
        data,
        borderColor: stroke,
        backgroundColor: isSinglePoint ? stroke : isFilled ? 'transparent' : stroke,
        borderWidth: 1.5,
        pointRadius: isSinglePoint ? 2 : 0,
        pointStyle: 'rectRounded',
        // Stepped charts hide the point-hover marker in favor of the column highlight.
        pointHoverRadius: isStepped ? 0 : MAX_POINT_RADIUS,
        pointHoverBackgroundColor: 'transparent',
        pointHoverBorderColor: stroke,
        pointHoverBorderWidth: isStepped ? 0 : 1.5,
        pointHoverBorderRadius: 1,
        fill: isFilled ? 'origin' : false,
        stepped: props.stepped ?? false,
        hidden: props.hiddenSeries?.includes(label) ?? false,
        colorName,
      };
    });

    return { datasets };
  }, [
    filteredDataPoints,
    props.timeSeries.metadata,
    theme,
    props.seriesOrder,
    props.stepped,
    props.fillSeries,
    props.colorName,
    props.colorNameBySeries,
    props.disjointSeries,
    props.hiddenSeries,
    props.highlightedSeries,
    isStepped,
  ]);

  const chartData = useMemo(() => ({ datasets }), [datasets]);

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

  // ---- Hover sync: publish this chart's hovered instant, repaint on a neighbour's.

  const chartRef = useRef<Chart<'line', { x: number; y: number }[]> | null>(null);
  const {
    enabled: syncEnabled,
    externalHoverTimeMs,
    publishHoverTime,
    clearHoverTime,
    handleMarkerHover,
  } = useChartHoverParticipant({
    label: 'LineChart',
    chart: () => chartRef.current,
    container: containerRef,
    restingLabelDisplay: props.annotationLabels !== 'hover',
    // Sparklines are too small to read a rule on and too many to repaint per mousemove.
    disabled: props.compact === true,
  });

  // ---- Layout

  const { tooltipPosition, handleChartPointerMove, setPositionFromChartTooltip } =
    useCursorTrackedTooltipPosition();

  const externalTooltipHandler: TooltipOptions<'line'>['external'] = useCallback(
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
          const borderColor = datasets[datasetIndex]?.borderColor;
          return {
            lines: b.lines,
            color: typeof borderColor === 'string' && borderColor !== '' ? borderColor : 'black',
          };
        });

        setPositionFromChartTooltip(tooltip.caretX, context.chart.chartArea);
        setTooltipData({
          title: titleLines,
          body: bodyLines,
          opacity: tooltip.opacity,
        });
      }
    },
    [datasets, setPositionFromChartTooltip],
  );

  const { legendItems, onLegendItems } = useLegend();

  const onPointClickProp = props.onPointClick;
  const handleChartClick: NonNullable<ChartOptions<'line'>['onClick']> = useCallback(
    (event, _elements, chart) => {
      if (onPointClickProp === undefined) return;
      if (event.native === null || event.native === undefined) return;
      const bucketMs = bucketTimestampAtEvent(chart, event.native);
      if (bucketMs !== undefined) onPointClickProp(bucketMs);
    },
    [onPointClickProp],
  );

  const onTimeRangeChangeProp = props.onTimeRangeChange;
  const snapToDataPointProp = props.snapToDataPoint;
  /** The zoom half of a brush: hand the range (snapped when configured) to the page time range. */
  const applyBrushedTimeRange = useCallback(
    (startMs: number, endMs: number) => {
      if (onTimeRangeChangeProp === undefined) return;
      if (shouldSnapToDataPoints(snapToDataPointProp, dataPoints.length)) {
        const snappedMin = snapToNearestDataPoint(startMs, dataPoints);
        const snappedMax = snapToNearestDataPoint(endMs, dataPoints);
        if (snappedMin !== undefined && snappedMax !== undefined && snappedMin !== snappedMax) {
          onTimeRangeChangeProp({ range: 'absolute', start: snappedMin, end: snappedMax });
        }
      } else {
        onTimeRangeChangeProp({
          range: 'absolute',
          start: Math.round(startMs),
          end: Math.round(endMs),
        });
      }
    },
    [onTimeRangeChangeProp, snapToDataPointProp, dataPoints],
  );

  /**
   * The brush menu's rows: `BrushAction`s curried with the finished range, plus "Zoom to
   * selection" when the page can act on it.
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

  const chartOptions = useMemo((): ChartOptions<'line'> => {
    const font = {
      size: 11,
      family: fontFamily.mono?.join(', ') ?? 'sans-serif',
    } as const;
    const gridLineColor = colorForTheme('separator1', theme);

    const [startTs, endTs] = selectedTimeDomain;
    const timeAxisFormatOptions = getChartTimeAxisFormattingOptions(startTs, endTs);

    const bucketSizeMs = props.timeSeries.bucketSizeSeconds
      ? durationInMs({ seconds: props.timeSeries.bucketSizeSeconds })
      : undefined;

    // Charts given an explicit domain share one page-wide tick grid, thinned to this chart's
    // width — so a spike reads at the same x across stacked charts. Auto ticks would re-derive
    // a grid per chart from its own width.
    const sharedTicks = fittedTimeTicks(props.timeDomain, props.width);

    return {
      clip: {
        top: MAX_POINT_RADIUS,
        bottom: MAX_POINT_RADIUS,
        left: MAX_POINT_RADIUS,
        right: MAX_POINT_RADIUS,
      },
      animation: false,
      layout: {
        autoPadding: false,
        padding: props.compact
          ? MAX_POINT_RADIUS
          : {
              right: LINE_PLOT_PADDING_PX,
              bottom: 12,
              top: 12,
              left: LINE_PLOT_PADDING_PX,
            },
      },
      interaction: {
        // Both modes hit-test by bucket rather than by nearest point. Stepped charts match the
        // column highlight they draw. The rest stop a pointer over an empty stretch — a split
        // chart's gap, a sparse series — from lighting up the closest point and its tooltip.
        mode: isStepped ? 'steppedNearest' : 'bucketNearest',
        intersect: false,
      },
      onClick: onPointClickProp === undefined ? undefined : handleChartClick,
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        bucketNearest: { bucketMs: bucketSizeMs },
        htmlLegend: {
          display: props.withLegend === true || hasHeader,
          onLegendItems,
          onToggle:
            props.onToggleSeries === undefined
              ? undefined
              : (label, isolate) => {
                  props.onToggleSeries?.(label, isolate);
                  return true;
                },
        },
        legend: {
          display: false,
        },
        crosshair: {
          // Stepped charts use the column highlight instead of the crosshair line.
          enabled: isStepped ? false : (props.withCrosshair ?? true),
          color: colorForTheme('fg4', theme),
        },
        lkReferenceLine: {
          enabled: referenceLine !== undefined,
          value: referenceLine?.value ?? 0,
          label: referenceLine?.label ?? '',
          color: referenceColor,
          font,
          formatValue: (value) =>
            readableNumber(value, { unit: unitType, formatOptions: { unitDisplay: 'short' } }),
          // The value sits in the y axis gutter; without an axis there is no gutter to hold it.
          // A name above the line already gives the value; the axis would print it twice.
          drawValue: displayTicks && referenceLine?.labelPosition !== 'above',
          reserveLabelSpace: referenceLine?.labelPosition !== 'above',
          ...(referenceLine?.lineWidth !== undefined && { lineWidth: referenceLine.lineWidth }),
          ...(referenceLine?.lineDash !== undefined && { lineDash: referenceLine.lineDash }),
          onLayout: onReferenceLayout,
        },
        hoverSync: {
          enabled: syncEnabled,
          // Read through a ref at draw time — the value moves per mousemove, and options that
          // change would force a chart update per frame.
          getTimeMs: () => externalHoverTimeMs.current,
          color: colorForTheme('fg4', theme),
        },
        steppedColumnHighlight: {
          enabled: isStepped,
          color: colorForTheme('fg4', theme),
        },
        steppedEdgeExtension: {
          enabled: isStepped,
        },
        leftGapFiller: {
          enabled: props.withLeftGapFiller ?? false,
        },
        patternFill: {
          enabled:
            (props.fillSeries?.length ?? 0) > 0 ||
            !props.timeSeries.metadata ||
            Object.keys(props.timeSeries.metadata).length <= 1,
          theme,
        },
        tooltip: {
          enabled: false,
          external: externalTooltipHandler,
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
            onZoomComplete: ({ chart }: { chart: Chart }) => {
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
            // After the inline plugins' `afterDatasetsDraw` passes (fills, highlights), so a
            // deploy marker is never painted over by the data it annotates.
            drawTime: 'afterDraw',
          },
          annotations: createAnnotationsConfig(
            props.timeSeries.annotations,
            props.width,
            selectedTimeDomain,
            {
              labelColor: colorForTheme('bg1', theme),
              labelVisibility: props.annotationLabels,
              onMarkerHover: handleMarkerHover,
            },
          ),
        },
      },
      scales: {
        // TIME AXIS
        x: {
          type: 'time',
          display: displayTicks,
          min: selectedTimeDomain[0],
          max: selectedTimeDomain[1],
          afterBuildTicks:
            sharedTicks === undefined
              ? undefined
              : (axis) => {
                  axis.ticks = sharedTicks.map((value) => ({ value }));
                },
          ticks: {
            source: 'auto',
            // The shared grid is already thinned to this width; autoSkip would break the
            // cross-chart alignment it exists for.
            autoSkip: sharedTicks === undefined,
            callback: function (value) {
              return typeof value === 'number'
                ? readableTimestamp(value, { formatOptions: timeAxisFormatOptions })
                : '';
            },
            maxRotation: 0,
            minRotation: 0,
            maxTicksLimit: Math.round(props.width / 200),
            padding: 4,
            font: {
              ...font,
              family: fontFamily.sans?.join(', ') ?? 'sans-serif',
            },
          },
          grid: {
            display: displayTicks,
            drawOnChartArea: false,
            offset: false,
            drawTicks: true,
            tickColor: gridLineColor,
            color: gridLineColor,
          },
          border: {
            display: displayTicks,
            color: gridLineColor,
          },
        },
        y: {
          min: 0,
          display: displayTicks,
          suggestedMax:
            referenceLine === undefined
              ? (props.suggestedYMax ?? props.maxSummaryValue)
              : Math.max(props.suggestedYMax ?? props.maxSummaryValue ?? 0, referenceLine.value),
          // Forced only for a chart the deploys lane sits under — see `yAxisWidth`.
          afterFit: yAxisWidth === undefined ? undefined : (scale) => (scale.width = yAxisWidth),
          ticks: {
            callback: createYTickCallback(unitType),
            maxTicksLimit: yMaxTicks,
            padding: 6,
            font: font,
          },
          grid: {
            display: displayTicks,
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
    selectedTimeDomain,
    externalTooltipHandler,
    onLegendItems,
    unitType,
    displayTicks,
    dataPoints,
    props.timeSeries.bucketSizeSeconds,
    props.timeSeries.metadata,
    props.timeSeries.annotations,
    props.annotationLabels,
    handleMarkerHover,
    chartMenu,
    props.width,
    props.withLegend,
    hasHeader,
    props.withCrosshair,
    props.withLeftGapFiller,
    props.withZoom,
    hasBrushActions,
    applyBrushedTimeRange,
    onPointClickProp,
    handleChartClick,
    props.maxSummaryValue,
    props.suggestedYMax,
    props.compact,
    referenceLine,
    referenceColor,
    onReferenceLayout,
    props.colorName,
    props.fillSeries,
    props.onToggleSeries,
    yAxisWidth,
    yMaxTicks,
    isStepped,
    syncEnabled,
  ]);

  const { markers: lastPointMarkers, plugin: lastPointPlugin } = useLastPointMarkers();

  const plugins = useMemo(
    () => [
      Filler,
      htmlLegendPlugin,
      crosshairPlugin,
      lkReferenceLinePlugin,
      hoverSyncPlugin,
      steppedColumnHighlightPlugin,
      steppedEdgeExtensionPlugin,
      leftGapFillerPlugin,
      patternFillPlugin,
      lastPointPlugin,
      zoomPlugin,
    ],
    [lastPointPlugin],
  );

  // Imperative chart creation removed; react-chartjs-2 manages lifecycle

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
      className="grid h-full max-w-full grid-rows-[minmax(0px,min-content)_minmax(0px,min-content)_minmax(0px,1fr)]"
      style={{ height: props.height }}
    >
      <div className="row-start-1">
        {props.legendPrefix !== undefined ? (
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            {props.legendPrefix}
            {props.withLegend && <ChartLegend legendItems={legendItems} className="mb-0" />}
          </div>
        ) : (
          props.withLegend && (
            // Inset like the plot, so the legend starts where the lines do.
            <div style={{ marginInline: LINE_PLOT_PADDING_PX }}>
              <ChartLegend legendItems={legendItems} />
            </div>
          )
        )}
      </div>
      <div className="row-start-2">{props.header?.(legendItems)}</div>

      <div className="relative row-start-3 grow">
        <div
          className={cn(
            'relative h-full',
            // The brush affordance wins when both gestures are on — a drag is the richer read.
            props.withZoom
              ? 'cursor-crosshair'
              : onPointClickProp !== undefined && 'cursor-pointer',
          )}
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
          <Line
            ref={chartRef}
            data={chartData}
            options={chartOptions}
            plugins={plugins}
            className="overflow-hidden"
          />
          <ReferenceLineLabel
            label={referenceLine?.label ?? ''}
            color={referenceColor}
            layout={referenceLayout}
            position={referenceLine?.labelPosition}
          />
          <PulsingOverlay
            markers={lastPointMarkers}
            enabled={props.withMoreDataIndicator ?? false}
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

function shouldSnapToDataPoints(
  snapOption: boolean | number | undefined,
  dataPointCount: number,
): boolean {
  if (snapOption === undefined || snapOption === false) {
    return false;
  }
  if (snapOption === true) {
    return true;
  }
  return dataPointCount >= snapOption;
}

function snapToNearestDataPoint(
  targetMs: number,
  dataPoints: readonly AnalyticsTimeSeries_DataPoint[],
): number | undefined {
  let closestMs: number | undefined = undefined;
  let closestDistance = Infinity;

  for (const dp of dataPoints) {
    if (dp.timestamp === undefined) {
      continue;
    }
    const dpMs = timestampMs(dp.timestamp);
    const distance = Math.abs(dpMs - targetMs);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestMs = dpMs;
    } else {
      break;
    }
  }

  return closestMs;
}
