/**
 * Vertical time markers for the time-series charts, from `AnalyticsTimeSeries.annotations`. Shared
 * so a marker looks the same on a line chart and a histogram; `chartjs-plugin-annotation` is
 * registered globally in `chartjs-setup`. Markers are display-only ink — the deploy actions they
 * used to take clicks for live in `DeployLane`, off the plot, where the chart's own click and
 * brush gestures cannot collide with them.
 */
import { timestampMs } from '@bufbuild/protobuf/wkt';
import { rawColors } from '@repo/bytes-core/colors/raw-colors';
import { type AnnotationOptions, type PartialEventContext } from 'chartjs-plugin-annotation';

import type { AnalyticsTimeSeries } from '@/gen/proto/cloud_analytics_pb';

/**
 * How a marker's label shows. `always` is the default: server-sent annotations are few per chart,
 * and a label with no hover affordance is all a touch or keyboard user gets. A page expecting many
 * markers at once — the agent dashboard's deploy chips drew a wall of overlapping labels — opts
 * into `hover`, which shows a label only while its marker is hovered.
 */
export type AnnotationLabelVisibility = 'always' | 'hover';

const ANNOTATION_COLOR_DEFAULT = rawColors.orange['700'];
const ANNOTATION_LABEL_PADDING = 2;
const ANNOTATION_LABEL_FONT = { size: 8, family: 'monospace', weight: 'normal' } as const;
/** The space between a marker's line and its label, the same for every label, edge or interior. */
const ANNOTATION_LABEL_GAP = 4;
const ANNOTATION_BORDER_WIDTH = 1;

/**
 * The highlighted treatment: wider and brighter than the resting 1px line. Applied on hovering
 * the line itself, and on hovering the deploys lane's pill for this instant.
 */
const ANNOTATION_BORDER_WIDTH_HIGHLIGHT = 2;
const ANNOTATION_COLOR_HIGHLIGHT = rawColors.orange['500'];

/**
 * The share of the chart's width, centered on a marker, inside which the pointer counts as hovering
 * it. The line is one pixel of ink, so a narrow window makes the label unreachable in practice; a
 * fifth of the chart means a pointer near a marker shows its label.
 */
const ANNOTATION_HOVER_WINDOW_FRACTION = 0.2;

/** Hover reach on tiny charts, where the width fraction would shrink to nothing. */
const ANNOTATION_HIT_TOLERANCE_MIN = 10;

/**
 * Where the first label sits below the line's midpoint, and how far each further row drops below
 * that. Labels only take a lower row when they would overlap a label to their left: rows were
 * once dealt by position in the whole list, and on a short chart the later deploys' labels then
 * fell below the plot and were clipped whenever a cluster was hovered.
 */
const ANNOTATION_LABEL_Y_OFFSET = 8;
const ANNOTATION_LABEL_ROW_HEIGHT = 12;

/**
 * The row of each label: the lowest row free of every earlier label (by x) whose box would overlap
 * this one's. Labels far enough apart to both fit share the first row. `labelWidths[i]` is the
 * label's own width; a label reaches from its line to the right.
 */
export function labelRows(xPositions: readonly number[], labelWidths: readonly number[]): number[] {
  const order = xPositions.map((_, index) => index).sort((a, b) => xPositions[a]! - xPositions[b]!);
  const rows = Array.from({ length: xPositions.length }, () => 0);
  const placed: number[] = [];
  for (const index of order) {
    const taken = new Set(
      placed
        .filter((other) => xPositions[index]! - xPositions[other]! < labelWidths[other]!)
        .map((other) => rows[other]!),
    );
    let row = 0;
    while (taken.has(row)) row += 1;
    rows[index] = row;
    placed.push(index);
  }
  return rows;
}

/**
 * The slice of a drawn annotation element the highlight treatments mutate. Structural rather than
 * the plugin's own type, so tests can exercise them without building a real chart.
 */
export interface DeployAnnotationElement {
  options: { xMin?: unknown; borderWidth?: unknown; borderColor?: unknown };
  label?: { options: { display?: unknown } };
}

/** The slice of the plugin's `EventContext` the hover hooks touch. */
export interface AnnotationHoverContext {
  element: DeployAnnotationElement;
}

function setHighlight(element: DeployAnnotationElement, highlighted: boolean): void {
  element.options.borderWidth = highlighted
    ? ANNOTATION_BORDER_WIDTH_HIGHLIGHT
    : ANNOTATION_BORDER_WIDTH;
  element.options.borderColor = highlighted ? ANNOTATION_COLOR_HIGHLIGHT : ANNOTATION_COLOR_DEFAULT;
}

/**
 * Widens and brightens a hovered marker's line, restoring it on leave. The label stays as it is:
 * identifying a deploy is the lane's job, and labels revealed on the plot overlap when deploys
 * sit close together.
 *
 * Mutates the drawn element in place and returns true, which asks chart.js for a re-render. It must
 * not call `Chart.update` instead: update replays the pointer event before it returns, so a hover
 * hook that updates re-enters itself until the stack runs out and the tab locks up.
 */
export function setHoverAffordance(
  { element }: AnnotationHoverContext,
  hovering: boolean,
): boolean {
  setHighlight(element, hovering);
  return true;
}

/**
 * Highlights the markers at `instantsMs` and reveals their labels — telling close lines apart is
 * what the reader hovered the lane's pill for, and a cluster pill names several instants at once.
 * Every other element resets to its resting treatment. `restingLabelDisplay` is that chart's
 * label-visibility mode (`true` for `always`), so clearing a highlight cannot hide labels a chart
 * shows permanently. Callers pass the drawn elements (`annotationPlugin.getAnnotations(chart)`)
 * and re-render afterwards.
 */
export function applyDeployHighlights(
  elements: readonly DeployAnnotationElement[],
  instantsMs: readonly number[] | undefined,
  restingLabelDisplay: boolean,
): void {
  for (const element of elements) {
    const highlighted =
      instantsMs !== undefined &&
      typeof element.options.xMin === 'number' &&
      instantsMs.includes(element.options.xMin);
    setHighlight(element, highlighted);
    if (element.label) {
      element.label.options.display = highlighted || restingLabelDisplay;
    }
  }
}

/**
 * The plugin's own rule for keeping a label inside the plot: a centred label that would spill past
 * an edge is moved in so its box sits `padding` inside that edge. Mirrored here because the
 * plugin applies `xAdjust` after this move, so the shift that puts a label beside its line has to
 * take the move into account.
 */
function clampedLabelCenter(
  lineX: number,
  labelWidth: number,
  area: { left: number; right: number },
): number {
  const half = labelWidth / 2;
  const padding = ANNOTATION_LABEL_PADDING;
  if (labelWidth > area.right - area.left) return (area.right + area.left) / 2;
  let center = lineX;
  if (area.left >= center - padding - half) center = area.left + padding + half;
  if (area.right <= center + padding + half) center = area.right - padding - half;
  return center;
}

/**
 * The label box's width as the plugin will measure it: the text in the label font plus the
 * padding. Measured rather than estimated so the gap beside the line comes out the same on every
 * label — an estimate's error would show up as a gap that varies with the text.
 */
function measureLabelWidth(ctx: CanvasRenderingContext2D, content: string): number {
  ctx.save();
  const { weight, size, family } = ANNOTATION_LABEL_FONT;
  ctx.font = `${weight} ${size}px ${family}`;
  const width = ctx.measureText(content).width;
  ctx.restore();
  return width + 2 * ANNOTATION_LABEL_PADDING;
}

/**
 * How far to shift a label so it sits `ANNOTATION_LABEL_GAP` beside its line. The label extends
 * right, unless that would run past the plot's right edge. A line near an edge would have its
 * centred label moved inward by the plugin first (`clampedLabelCenter`); without allowing for
 * that, the label landed a whole label's width from the line at the edges. Exported for its tests.
 */
export function labelXAdjust(
  lineX: number,
  labelWidth: number,
  area: { left: number; right: number },
): number {
  const extendsRight = lineX + ANNOTATION_LABEL_GAP + labelWidth <= area.right;
  const wantedCenter = extendsRight
    ? lineX + ANNOTATION_LABEL_GAP + labelWidth / 2
    : lineX - ANNOTATION_LABEL_GAP - labelWidth / 2;
  return wantedCenter - clampedLabelCenter(lineX, labelWidth, area);
}

export function createAnnotationsConfig(
  annotations: AnalyticsTimeSeries['annotations'],
  chartWidth: number,
  timeDomain: readonly [number, number],
  options: {
    labelColor: string;
    labelVisibility?: AnnotationLabelVisibility;
    /**
     * Fired with a marker's instant as the pointer enters and leaves its hover window (`hover`
     * label mode only) — the chart publishes it on the hover-sync bus so the same deploy
     * highlights on every chart, itself included, as hovering the deploys lane's pill does.
     */
    onMarkerHover?: (instantMs: number, hovering: boolean) => void;
  },
): Record<string, AnnotationOptions<'line'>> {
  const { labelColor, labelVisibility = 'always', onMarkerHover } = options;
  if (!annotations || annotations.length === 0) {
    return {};
  }

  const [startTs, endTs] = timeDomain;
  const result: Record<string, AnnotationOptions<'line'>> = {};

  const placed = annotations.filter((annotation) => annotation.timestamp !== undefined);
  const xValues = placed.map((annotation) => timestampMs(annotation.timestamp!));
  const xPositions = xValues.map((xValue) =>
    endTs > startTs ? ((xValue - startTs) / (endTs - startTs)) * chartWidth : 0,
  );
  // An estimate, for the stacking below: the canvas is not at hand here to measure with.
  const labelWidths = placed.map(
    (annotation) => 5.7 * annotation.label.length + 2 * ANNOTATION_LABEL_PADDING,
  );
  const rows = labelRows(xPositions, labelWidths);

  placed.forEach((annotation, index) => {
    const xValue = xValues[index]!;
    const labelWidth = labelWidths[index]!;

    // Resolved per draw against the real plot, whose edges the tile width cannot place: the y-axis
    // gutter and the padding sit inside `chartWidth`. Before the chart has laid out, half the
    // label — the interior shift — is the best guess.
    const xAdjust = (context: PartialEventContext): number => {
      const chart = context.chart;
      const xScale = chart?.scales['x'];
      if (chart?.chartArea === undefined || xScale === undefined) return labelWidth / 2;
      const width = chart.ctx ? measureLabelWidth(chart.ctx, annotation.label) : labelWidth;
      return labelXAdjust(xScale.getPixelForValue(xValue), width, chart.chartArea);
    };

    const line: AnnotationOptions<'line'> = {
      type: 'line',
      xMin: xValue,
      xMax: xValue,
      borderColor: ANNOTATION_COLOR_DEFAULT,
      borderWidth: ANNOTATION_BORDER_WIDTH,
      display: true,
      label: {
        display: labelVisibility === 'always',
        content: annotation.label,
        color: labelColor,
        backgroundColor: ANNOTATION_COLOR_DEFAULT,
        borderRadius: 2,
        padding: {
          top: ANNOTATION_LABEL_PADDING,
          right: ANNOTATION_LABEL_PADDING,
          bottom: 1,
          left: ANNOTATION_LABEL_PADDING,
        },
        xAdjust,
        yAdjust: ANNOTATION_LABEL_Y_OFFSET + rows[index]! * ANNOTATION_LABEL_ROW_HEIGHT,
        font: ANNOTATION_LABEL_FONT,
      },
    };
    if (labelVisibility === 'hover') {
      // The tolerance reaches out from each side of the line, so half the window per side.
      line.hitTolerance = Math.max(
        ANNOTATION_HIT_TOLERANCE_MIN,
        (chartWidth * ANNOTATION_HOVER_WINDOW_FRACTION) / 2,
      );
      // The local mutation is the affordance for a chart outside any hover-sync provider; with a
      // provider, the bus round-trip re-applies it (plus the label) through the highlight repaint.
      line.enter = (context) => {
        onMarkerHover?.(xValue, true);
        return setHoverAffordance(context, true);
      };
      line.leave = (context) => {
        onMarkerHover?.(xValue, false);
        return setHoverAffordance(context, false);
      };
    }
    result[`line-${index}`] = line;
  });

  return result;
}
