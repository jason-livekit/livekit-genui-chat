/**
 * The brush-menu state `LineChart`/`Histogram` both use: whether a finished brush is waiting on a
 * menu pick, and the range it covers. Shared so the two chart types cannot drift apart in how a
 * finished drag turns into a menu.
 */
import { useCallback, useMemo, useState } from 'react';

export type ChartMenuState =
  | {
      anchor: { x: number; y: number };
      overlayRect: { left: number; top: number; width: number; height: number };
      startMs: number;
      endMs: number;
    }
  | undefined;

export function useChartActionsMenu() {
  const [menuState, setMenuState] = useState<ChartMenuState>(undefined);

  // Hand-memoized because the charts feed this into their chart.js options: a new identity every
  // render rebuilds the options, and each rebuild runs `chart.update()`, whose legend hook sets
  // React state — an infinite update loop that hangs the tab. Not left to React Compiler because
  // Storybook, where these charts' tests run, builds them uncompiled.
  const dismiss = useCallback(() => setMenuState(undefined), []);

  /**
   * A finished brush: opens the menu when there is a range action to offer, otherwise reports no
   * menu so the caller zooms straight through instead.
   */
  const handleBrushFinished = useCallback(
    (options: {
      startMs: number;
      endMs: number;
      overlayRect: { left: number; top: number; width: number; height: number };
      anchor: { x: number; y: number };
      hasBrushActions: boolean;
    }): boolean => {
      if (!options.hasBrushActions) return false;
      setMenuState({
        anchor: options.anchor,
        overlayRect: options.overlayRect,
        startMs: options.startMs,
        endMs: options.endMs,
      });
      return true;
    },
    [],
  );

  return useMemo(
    () => ({ menuState, dismiss, handleBrushFinished }),
    [menuState, dismiss, handleBrushFinished],
  );
}
