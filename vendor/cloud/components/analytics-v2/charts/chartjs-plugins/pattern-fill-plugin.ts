import { createSquareDotPattern } from '@repo/bytes-react';
import type { Chart, ChartType, Plugin } from 'chart.js';
import { getStepColumnBounds, normalizeSteppedMode } from './stepped-line-geometry';

const PLUGIN_ID = 'patternFill';

interface PatternFillPluginOptions {
  enabled?: boolean;
  theme: 'light' | 'dark';
}

declare module 'chart.js' {
  interface PluginOptionsByType<TType extends ChartType = ChartType> {
    [PLUGIN_ID]?: PatternFillPluginOptions;
  }
}

/**
 * Draws a square-dot pattern fill under line datasets with a vertical gradient fade (full opacity
 * at top, transparent at bottom).
 *
 * The pattern+gradient composite is pre-rendered on an offscreen canvas and cached. On each draw
 * frame only a clip-and-drawImage is needed, avoiding expensive `destination-out` compositing in
 * the hot path.
 */
export const patternFillPlugin: Plugin<'line', PatternFillPluginOptions> = {
  id: PLUGIN_ID,
  beforeDatasetDraw(chart: Chart<'line'>, args, options) {
    if (options?.enabled !== true) {
      return;
    }

    const { ctx } = chart;
    if (!ctx) return;
    const dataset = chart.data.datasets[args.index];
    const meta = chart.getDatasetMeta(args.index);
    if (
      dataset === undefined ||
      meta.visible !== true ||
      dataset.fill === undefined ||
      dataset.fill === false
    ) {
      return;
    }

    // The pattern is composited in the series colour; a gradient or canvas pattern has none.
    const color = dataset.borderColor;
    if (typeof color !== 'string') {
      return;
    }
    const chartArea = chart.chartArea;
    const yScale = chart.scales.y;
    if (yScale === undefined) {
      return;
    }

    const points = meta.data;
    const firstPoint = points[0];
    const lastPoint = points[points.length - 1];
    if (firstPoint === undefined || lastPoint === undefined) {
      return;
    }

    const areaWidth = Math.ceil(chartArea.width);
    const areaHeight = Math.ceil(chartArea.height);
    if (areaWidth <= 0 || areaHeight <= 0) {
      return;
    }

    const composited = getCompositedFill(color, options.theme, false, areaWidth, areaHeight);
    if (composited === null) {
      return;
    }

    const baseline = yScale.getPixelForValue(yScale.min);
    ctx.save();
    clipToFillPath(ctx, points, dataset.stepped, chartArea, baseline);
    ctx.drawImage(composited, chartArea.left, chartArea.top);
    ctx.restore();

    // Brighten the hovered column's fill, matching `lkHistogramPlugin`'s per-bar hover pattern.
    // Only stepped datasets have a "column" to hover in the first place — a smooth line's fill has
    // no per-segment hover concept.
    const mode = normalizeSteppedMode(dataset.stepped);
    if (mode === undefined) {
      return;
    }
    const active = chart.getActiveElements().find((el) => el.datasetIndex === args.index);
    const hoveredIndex = active?.index;
    if (hoveredIndex == null) {
      return;
    }
    const cur = points[hoveredIndex];
    if (cur === undefined) {
      return;
    }

    const { left, right } = getStepColumnBounds(
      cur,
      points[hoveredIndex - 1],
      points[hoveredIndex + 1],
      mode,
      chartArea,
    );
    if (!(right > left)) {
      return;
    }

    const hoveredComposited = getCompositedFill(color, options.theme, true, areaWidth, areaHeight);
    if (hoveredComposited === null) {
      return;
    }

    ctx.save();
    clipToFillPath(ctx, points, dataset.stepped, chartArea, baseline);
    ctx.beginPath();
    ctx.rect(left, chartArea.top, right - left, chartArea.bottom - chartArea.top);
    ctx.clip();
    ctx.drawImage(hoveredComposited, chartArea.left, chartArea.top);
    ctx.restore();
  },
};

/**
 * Clips the canvas to the fill region's polygon: the dataset's top edge (honoring `stepped`
 * interpolation and edge extension) closed off along the baseline. Shared by the base fill draw
 * and the hover-bright overlay so both clip to exactly the same shape.
 */
function clipToFillPath(
  ctx: CanvasRenderingContext2D,
  points: readonly { readonly x: number; readonly y: number }[],
  stepped: Parameters<typeof normalizeSteppedMode>[0],
  chartArea: { left: number; right: number },
  baselineY: number,
): void {
  ctx.beginPath();
  const edge = traceTopEdge(ctx, points, stepped, chartArea);
  if (edge === undefined) {
    return;
  }
  ctx.lineTo(edge.endX, baselineY);
  ctx.lineTo(edge.startX, baselineY);
  ctx.closePath();
  ctx.clip();
}

/**
 * Traces the top edge of the fill region, honoring Chart.js `stepped` interpolation so the dotted
 * fill boundary stays flush with the line instead of cutting a straight diagonal across the steps.
 * For a stepped dataset, also extends the first/last point's flat segment out to `chartArea`'s
 * edge — matching `stepped-edge-extension-plugin`'s line-stroke extension — so the fill doesn't
 * stop short of where the roofline itself now reaches. Returns the actual start/end coordinates
 * used, so the caller can close the fill polygon at the right x (undefined if there are no points).
 *
 * Mirrors Chart.js's own `_steppedLineTo` cornering (helpers.dataset.js) exactly, including its
 * counterintuitive naming: `'before'` draws the flat at the *previous* point then steps at the
 * current x; `'after'` steps at the previous x then draws the flat at the current point. Swapping
 * these shifts the fill one bucket off the line.
 */
function traceTopEdge(
  ctx: CanvasRenderingContext2D,
  points: readonly { readonly x: number; readonly y: number }[],
  stepped: Parameters<typeof normalizeSteppedMode>[0],
  chartArea: { left: number; right: number },
): { startX: number; endX: number } | undefined {
  const first = points[0];
  if (first === undefined) {
    return undefined;
  }

  const mode = normalizeSteppedMode(stepped);
  const canExtend = mode !== undefined;

  const startX = canExtend && first.x > chartArea.left ? chartArea.left : first.x;
  ctx.moveTo(startX, first.y);
  if (startX !== first.x) {
    ctx.lineTo(first.x, first.y);
  }

  let prev = first;
  for (let i = 1; i < points.length; i++) {
    const point = points[i];
    if (point === undefined) {
      continue;
    }
    if (mode === 'before') {
      // Flat at the previous value, then step vertically at the current x.
      ctx.lineTo(point.x, prev.y);
      ctx.lineTo(point.x, point.y);
    } else if (mode === 'after') {
      // Step vertically at the previous x, then flat at the current value.
      ctx.lineTo(prev.x, point.y);
      ctx.lineTo(point.x, point.y);
    } else if (mode === 'middle') {
      const midX = (prev.x + point.x) / 2;
      ctx.lineTo(midX, prev.y);
      ctx.lineTo(midX, point.y);
      ctx.lineTo(point.x, point.y);
    } else {
      ctx.lineTo(point.x, point.y);
    }
    prev = point;
  }

  const endX = canExtend && prev.x < chartArea.right ? chartArea.right : prev.x;
  if (endX !== prev.x) {
    ctx.lineTo(endX, prev.y);
  }

  return { startX, endX };
}

/**
 * Returns an offscreen canvas with the dot pattern already composited with a vertical gradient
 * fade. Cached by `color:theme:isHovered:width:height` so the expensive `destination-out`
 * compositing only runs when the chart area dimensions, color, or hover state change.
 */
const compositedCache = new Map<string, HTMLCanvasElement>();

function getCompositedFill(
  color: string,
  theme: 'light' | 'dark',
  isHovered: boolean,
  width: number,
  height: number,
): HTMLCanvasElement | null {
  const key = `${color}:${theme}:${isHovered}:${width}:${height}`;
  const cached = compositedCache.get(key);
  if (cached !== undefined) {
    return cached;
  }

  const pattern = createSquareDotPattern(color, theme, isHovered);
  if (typeof pattern === 'string') {
    // createSquareDotPattern returns 'transparent' when the canvas API fails.
    return null;
  }

  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const offCtx = offscreen.getContext('2d');
  if (offCtx === null) {
    return null;
  }

  offCtx.fillStyle = pattern;
  offCtx.fillRect(0, 0, width, height);

  // Vertical gradient fade: opacity is already baked into the pattern pixels, so we only need
  // destination-out to carve the fade without touching globalAlpha.
  offCtx.globalCompositeOperation = 'destination-out';
  const gradient = offCtx.createLinearGradient(0, 0, 0, height);
  // eslint-disable-next-line lk-colors/no-hardcoded-color
  gradient.addColorStop(0, 'rgba(255,255,255,0)');
  // eslint-disable-next-line lk-colors/no-hardcoded-color
  gradient.addColorStop(1, 'rgba(255,255,255,1)');
  offCtx.fillStyle = gradient;
  offCtx.fillRect(0, 0, width, height);

  compositedCache.set(key, offscreen);
  return offscreen;
}
