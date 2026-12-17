import { useCallback, useRef, useState } from 'react';
import type { Placement } from '@floating-ui/react';

/** Minimum cursor-Y movement, in pixels, before the tooltip repositions vertically. */
export const TRACKED_TOOLTIP_Y_TOLERANCE = 25;

/** Gap, in pixels, between the reference point and the floating tooltip (`offset`'s `mainAxis`). */
export const TRACKED_TOOLTIP_OFFSET = 25;

/** Shared `useFloating` placement for chart tooltips. */
export const TRACKED_TOOLTIP_PLACEMENT: Placement = 'bottom-start';

/**
 * Positions a chart.js `external` tooltip so its Y follows the cursor (clamped to the chart area)
 * rather than the hovered data point, and only repaints once the cursor has moved past
 * `yTolerancePx` to avoid jittery re-renders. X still comes from chart.js's own tooltip (`caretX`),
 * so it snaps to the hovered data point as usual.
 */
export function useCursorTrackedTooltipPosition(
  yTolerancePx: number = TRACKED_TOOLTIP_Y_TOLERANCE,
) {
  const [tooltipPosition, setTooltipPosition] = useState<{ x: number; y: number } | undefined>(
    undefined,
  );

  /** Latest pointer Y (relative to the chart canvas), used instead of the data point's Y. */
  const cursorYRef = useRef<number | undefined>(undefined);
  /**
   * Latest data-driven X and chart bounds, cached so mousemove can reposition without waiting on
   * chart.js.
   */
  const caretXRef = useRef<number | undefined>(undefined);
  const chartAreaRef = useRef<{ top: number; bottom: number } | undefined>(undefined);
  /**
   * Last Y actually committed to tooltipPosition, so small cursor movements don't trigger a
   * repaint.
   */
  const lastCommittedYRef = useRef<number | undefined>(undefined);

  const handleChartPointerMove = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      cursorYRef.current = event.clientY - rect.top;

      if (caretXRef.current === undefined) return;
      const area = chartAreaRef.current;
      const clampedCursorY = area
        ? Math.min(Math.max(cursorYRef.current, area.top), area.bottom)
        : cursorYRef.current;

      if (
        lastCommittedYRef.current !== undefined &&
        Math.abs(clampedCursorY - lastCommittedYRef.current) < yTolerancePx
      ) {
        return;
      }

      lastCommittedYRef.current = clampedCursorY;
      setTooltipPosition({ x: caretXRef.current, y: clampedCursorY });
    },
    [yTolerancePx],
  );

  /** Call from a chart.js `external` tooltip handler with the current `caretX` and `chartArea`. */
  const setPositionFromChartTooltip = useCallback(
    (caretX: number, chartArea: { top: number; bottom: number }) => {
      chartAreaRef.current = { top: chartArea.top, bottom: chartArea.bottom };
      caretXRef.current = caretX;
      const cursorY = cursorYRef.current ?? (chartArea.top + chartArea.bottom) / 2;
      const clampedCursorY = Math.min(Math.max(cursorY, chartArea.top), chartArea.bottom);
      lastCommittedYRef.current = clampedCursorY;
      setTooltipPosition({ x: caretX, y: clampedCursorY });
    },
    [],
  );

  return { tooltipPosition, handleChartPointerMove, setPositionFromChartTooltip };
}
