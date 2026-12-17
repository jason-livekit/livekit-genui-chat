'use client';

import { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import type { Chart } from 'chart.js';
import annotationPlugin from 'chartjs-plugin-annotation';

import { applyDeployHighlights } from './chart-annotations';

/**
 * Hover synchronisation for charts that share a time domain: hovering one chart draws a rule at
 * the same instant on its neighbours, so "what was traffic doing when latency spiked" is one
 * gesture instead of a memory exercise.
 *
 * A ref-based event bus rather than React state on purpose — a mousemove per frame through
 * setState would re-render every chart on the page. Subscribers repaint their own canvas
 * directly; React never hears about it.
 */

export interface ChartHoverEvent {
  /** The hovered instant, or undefined when the pointer left the plot. */
  timeMs: number | undefined;
  /** Which chart published it, so it can skip drawing over its own crosshair. */
  source: symbol;
  /**
   * Present makes this a highlight event: deploy instants to highlight (wider line, label shown)
   * on every chart drawing their markers. The deploys lane's pills and a hovered marker line both
   * publish it. A cluster pill names several instants at once, and `[]` clears. A highlight event
   * leaves the hover rule alone, and a rule event (field absent) leaves the highlights alone —
   * the two must interleave, because a mousemove stream keeps publishing rule events while a
   * marker under the pointer holds a highlight.
   */
  deployHighlightsMs?: number[];
}

export interface ChartHoverSyncBus {
  publish(event: ChartHoverEvent): void;
  subscribe(listener: (event: ChartHoverEvent) => void): () => void;
}

/** The bus alone, separable from React so the mechanics are testable without a render. */
export function createChartHoverSyncBus(): ChartHoverSyncBus {
  const listeners = new Set<(event: ChartHoverEvent) => void>();
  return {
    publish: (event) => {
      for (const listener of listeners) listener(event);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const ChartHoverSyncContext = createContext<ChartHoverSyncBus | undefined>(undefined);

/** Charts under one provider hover together. Charts outside any provider behave as before. */
export function ChartHoverSyncProvider(props: React.PropsWithChildren): React.JSX.Element {
  const bus = useRef<ChartHoverSyncBus | undefined>(undefined);
  bus.current ??= createChartHoverSyncBus();
  return (
    <ChartHoverSyncContext.Provider value={bus.current}>
      {props.children}
    </ChartHoverSyncContext.Provider>
  );
}

export function useChartHoverSync(): ChartHoverSyncBus | undefined {
  return useContext(ChartHoverSyncContext);
}

/**
 * The subscriber half of the sync, shared by the chart shapes: repaint on a neighbour's hover,
 * at most once per frame, and only while the chart is on screen — a long page repaints what the
 * reader can see, not every canvas under the provider. A chart scrolling back in gets one
 * catch-up draw, so it never re-enters wearing a stale rule.
 *
 * Returns the hovered instant as a ref, for the chart's hover-sync plugin to read at draw time.
 * Internal to `useChartHoverParticipant`, which is what the charts call.
 */
function useHoverSyncRepaint(options: {
  bus: ChartHoverSyncBus | undefined;
  enabled: boolean;
  /** This chart's own publishing identity — its events must not repaint it. */
  source: React.RefObject<symbol>;
  /** What visibility is judged on: the chart's mount element. */
  container: React.RefObject<HTMLElement | null>;
  /** `chart.draw()` behind the caller's chart ref — the cached layout, never a full update. */
  draw: () => void;
  /**
   * Runs just before `draw` with the latest deploy highlights — the chart applies them to its
   * drawn marker elements (`applyDeployHighlights`), which must happen before the repaint that
   * shows them.
   */
  beforeDraw?: (deployHighlightsMs: number[] | undefined) => void;
}): React.RefObject<number | undefined> {
  const { bus, enabled, source, container } = options;
  const externalHoverTimeMs = useRef<number | undefined>(undefined);
  const externalDeployHighlights = useRef<number[] | undefined>(undefined);
  const onScreen = useRef(true);
  const frame = useRef<number | undefined>(undefined);

  // The callbacks are read through refs so the subscription below survives a re-render. The
  // callers pass fresh closures every render, and an effect keyed on them re-subscribed each
  // time — and its cleanup cancelled the frame a highlight event had just scheduled. A marker
  // hover on a chart whose tooltip re-renders it in the same gesture then never showed its label.
  const draw = useRef(options.draw);
  const beforeDraw = useRef(options.beforeDraw);
  draw.current = options.draw;
  beforeDraw.current = options.beforeDraw;

  useEffect(() => {
    if (!enabled || bus === undefined) return;

    // One repaint per frame however many events arrive.
    const schedule = () => {
      frame.current ??= requestAnimationFrame(() => {
        frame.current = undefined;
        beforeDraw.current?.(externalDeployHighlights.current);
        draw.current();
      });
    };

    const sameInstants = (a: number[] | undefined, b: number[] | undefined) =>
      a === b ||
      (a !== undefined &&
        b !== undefined &&
        a.length === b.length &&
        a.every((ms, i) => ms === b[i]));

    const unsubscribe = bus.subscribe((event) => {
      if (event.deployHighlightsMs !== undefined) {
        // A highlight event: applied on the publishing chart too — the hovered marker's own chart
        // must label it as well, which is why marker hover publishes under a source of its own.
        const next = event.deployHighlightsMs.length === 0 ? undefined : event.deployHighlightsMs;
        if (sameInstants(next, externalDeployHighlights.current)) return;
        externalDeployHighlights.current = next;
      } else {
        // A rule event. The hovered chart's own hover treatment already marks the spot.
        const next = event.source === source.current ? undefined : event.timeMs;
        if (next === externalHoverTimeMs.current) return;
        externalHoverTimeMs.current = next;
      }
      // Off screen: keep the instant, skip the paint — re-entry below catches up.
      if (onScreen.current) schedule();
    });

    const observer = new IntersectionObserver((entries) => {
      const visible = entries.some((entry) => entry.isIntersecting);
      if (visible === onScreen.current) return;
      onScreen.current = visible;
      if (visible) schedule();
    });
    if (container.current !== null) observer.observe(container.current);

    return () => {
      unsubscribe();
      observer.disconnect();
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
      frame.current = undefined;
    };
  }, [bus, enabled, source, container]);

  return externalHoverTimeMs;
}

/**
 * Everything a chart needs to take part in the sync, in one call: it repaints on a neighbour's
 * hover, publishes its own hovered instant, and publishes the deploy markers under its pointer.
 * Shared by `LineChart` and `Histogram`, which otherwise held this same block twice, verbatim.
 *
 * Marker hover publishes under a source of its own rather than the chart's: the highlight must
 * apply to this chart too, and the repaint skips rule events from a chart's own source. The
 * pointer can also sit inside several markers' hover windows at once, so hovered instants
 * accumulate in a set and the whole set publishes as one event (`[]` clears).
 */
export function useChartHoverParticipant(options: {
  /** Names this chart's publishing identities. Any string that tells the chart shapes apart. */
  label: string;
  /** The mounted chart, or null before the first render — read at event time, never stored. */
  chart: () => Chart | null;
  /** What on-screen visibility is judged on: the chart's mount element. */
  container: React.RefObject<HTMLElement | null>;
  /** The chart's label-visibility mode, so clearing a highlight cannot hide permanent labels. */
  restingLabelDisplay: boolean;
  /** The caller's own opt-out, on top of "there is a bus" — sparklines sit the sync out. */
  disabled?: boolean;
}) {
  const { label, chart, container, restingLabelDisplay, disabled } = options;
  const bus = useChartHoverSync();
  const enabled = bus !== undefined && disabled !== true;
  const source = useRef(Symbol(label));
  const markerSource = useRef(Symbol(`${label}MarkerHover`));
  const hoveredMarkers = useRef<Set<number>>(new Set());

  const externalHoverTimeMs = useHoverSyncRepaint({
    bus,
    enabled,
    source,
    container,
    draw: () => chart()?.draw(),
    // The deploys lane's hovered pill: highlight its marker(s) before the repaint shows them.
    beforeDraw: (deployHighlightsMs) => {
      const current = chart();
      if (current === null) return;
      applyDeployHighlights(
        annotationPlugin.getAnnotations(current),
        deployHighlightsMs,
        restingLabelDisplay,
      );
    },
  });

  /** The instant under the pointer, or undefined while the pointer is outside the plot. */
  const publishHoverTime = (event: React.MouseEvent) => {
    const current = chart();
    if (!enabled || bus === undefined || current === null || current.chartArea === undefined) {
      return;
    }
    const x = event.clientX - current.canvas.getBoundingClientRect().left;
    const inPlot = x >= current.chartArea.left && x <= current.chartArea.right;
    bus.publish({
      timeMs: inPlot ? current.scales['x']?.getValueForPixel(x) : undefined,
      source: source.current,
    });
  };

  /** The pointer left the chart entirely — clears the rule on every neighbour. */
  const clearHoverTime = () => {
    if (!enabled || bus === undefined) return;
    bus.publish({ timeMs: undefined, source: source.current });
  };

  // Hand-memoized because the charts feed this into their chart.js options: a new identity every
  // render rebuilds the options, and each rebuild runs `chart.update()`, whose legend hook sets
  // React state — an infinite update loop. Not left to React Compiler because Storybook, where
  // these charts' tests run, builds them uncompiled.
  const handleMarkerHover = useCallback(
    (instantMs: number, hovering: boolean) => {
      if (bus === undefined) return;
      if (hovering) hoveredMarkers.current.add(instantMs);
      else hoveredMarkers.current.delete(instantMs);
      bus.publish({
        timeMs: undefined,
        deployHighlightsMs: [...hoveredMarkers.current],
        source: markerSource.current,
      });
    },
    [bus],
  );

  return { enabled, externalHoverTimeMs, publishHoverTime, clearHoverTime, handleMarkerHover };
}
