'use client';

import { useMemo, useState } from 'react';
import {
  colorForTheme,
  sequentialChartColorNames,
  type AllTwoFaceColorNames,
  type ChartTwoFaceColorName,
} from '@repo/bytes-core/colors/two-face-colors';
import { useTheme } from '@repo/bytes-react';
import { Bar } from 'react-chartjs-2';

import '../charts/chartjs-setup';

import type {
  AnalyticsDistributionData,
  AnalyticsScalarData,
} from '@/gen/proto/cloud_analytics_pb';
import { readableScalar } from '@/lib/readable-values/readable-scalar';
import { getScalarNumberValue } from '../scalar/scalar-utils';
import { BLUR_OPACITY } from '../charts/chart-style';
import { distributionBarPlugin } from './distribution-bar-plugin';

function getNumericValue(d: AnalyticsScalarData): number {
  return getScalarNumberValue(d) || 0;
}

/** Only the non-semantic chart palette keys used for the neutral color rotation. */
const neutralColorKeys = sequentialChartColorNames;

/**
 * Maps dataset names (lowercased) to semantic chart colors. Names not listed here fall through to
 * the default chart color rotation.
 */
const semanticColorMap: Record<string, ChartTwoFaceColorName> = {
  fail: 'chartSerious',
  failed: 'chartSerious',
  error: 'chartSerious',
  errors: 'chartSerious',
  timeout: 'chartSerious',
  success: 'chartSuccess',
  succeeded: 'chartSuccess',
  pass: 'chartSuccess',
  passed: 'chartSuccess',
  maybe: 'chartModerate',
};

/**
 * Assigns a color key to each dataset name. Each semantic color (e.g. `chartSerious`) is only given
 * to the first dataset that matches — subsequent matches fall through to the neutral rotation so
 * every dataset gets a unique color.
 */
function assignColorKeys(names: string[]): ChartTwoFaceColorName[] {
  const usedSemanticColors = new Set<ChartTwoFaceColorName>();
  let neutralIndex = 0;

  return names.map((name) => {
    const semantic = semanticColorMap[name.toLowerCase()];
    if (semantic && !usedSemanticColors.has(semantic)) {
      usedSemanticColors.add(semantic);
      return semantic;
    }
    return neutralColorKeys[neutralIndex++ % neutralColorKeys.length] ?? 'chart1';
  });
}

export function DistributionBar(props: {
  data: AnalyticsDistributionData;
  /**
   * Segment order. `'alphabetical'` (default) keeps server-defined tiles stable regardless of the
   * order the backend returns. Pass `'as-given'` when the caller's order carries meaning — e.g. a
   * latency budget laid out in pipeline order, where the bar reads as time flowing left to right.
   */
  order?: 'alphabetical' | 'as-given';
  /**
   * Explicit color per segment, positionally matching `data.distribution`. Without it, colors come
   * from the semantic map plus a neutral rotation. Pass this when the segments already have colors
   * elsewhere in the same view, so one thing keeps one color across charts. Any palette token is
   * allowed, not just the chart colors, so a segment can be deliberately neutral.
   */
  colorNames?: AllTwoFaceColorNames[];
  /**
   * Legend layout. `'value-first'` (default) reads `42% Listening` in one weight. `'name-first'`
   * puts the segment name first and steps its value back — the name is what you scan for, so
   * leading with the number makes a multi-segment legend harder to read.
   */
  legend?: 'value-first' | 'name-first';
  /** Legend above the bar (default — the convention for the app's other charts) or below it. */
  legendPosition?: 'above' | 'below';
  /** Optional summary pinned to the far end of the legend row, e.g. the total the segments make up. */
  legendAside?: React.ReactNode;
  /**
   * Called with the segment's name when it is clicked on the bar. Not from the legend: clicking
   * a legend entry hides or shows its segment, and cmd/ctrl-click isolates it — the same
   * interaction as every other chart legend in the app.
   */
  onSegmentClick?: (name: string) => void;
}) {
  const data = props.data.distribution;
  const total = data.reduce((sum, d) => sum + getNumericValue(d), 0);
  /** Segments toggled off from the legend, by name. Hidden segments leave the bar and its scale. */
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const toggleSegment = (name: string, isolate: boolean) => {
    const names = data.filter((d) => getNumericValue(d) > 0).map((d) => d.name);
    setHidden((current) => {
      if (isolate) {
        // cmd/ctrl-click: show only this segment; if it is already the only one visible,
        // restore all — the other charts' legend behaviour.
        const alreadyIsolated = !current.has(name) && current.size === names.length - 1;
        if (alreadyIsolated) return new Set();
        return new Set(names.filter((n) => n !== name));
      }
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'light' ? 'light' : 'dark';
  const bg = colorForTheme('bg1', theme);
  const {
    onSegmentClick,
    order = 'alphabetical',
    colorNames,
    legend = 'value-first',
    legendPosition = 'above',
    legendAside,
  } = props;
  /**
   * Segment under the cursor, by name — set from the bar or from the legend, so pointing at either
   * one highlights both. Mirrors the `Distribution` doughnut, where hovering a slice dims the rest
   * of the legend and vice versa.
   */
  const [hovered, setHovered] = useState<string | null>(null);

  const { datasets, legendItems, shownTotal } = useMemo(() => {
    // Pair each entry with its caller-given index first, so explicit
    // `colorNames` stay aligned to the data even after filtering/sorting.
    const nonZero = data.map((d, i) => ({ d, i })).filter(({ d }) => getNumericValue(d) > 0);
    if (order === 'alphabetical') nonZero.sort((a, b) => a.d.name.localeCompare(b.d.name));
    const colorKeys =
      colorNames !== undefined
        ? nonZero.map(({ i }) => colorNames[i] ?? 'chart1')
        : assignColorKeys(nonZero.map(({ d }) => d.name));
    const entries = nonZero.map(({ d }, i) => ({
      d,
      hexColor: colorForTheme(colorKeys[i]!, theme),
    }));

    // The legend lists every segment, hidden or not — hiding must stay reversible. Only the
    // shown ones make it into the bar, and the scale is theirs: what is left fills the width.
    const shown = entries.filter(({ d }) => !hidden.has(d.name));
    const shownTotal = shown.reduce((sum, { d }) => sum + getNumericValue(d), 0);

    const datasets = shown.map(({ d, hexColor }) => {
      return {
        label: d.name,
        data: [getNumericValue(d)],
        backgroundColor: bg,
        borderWidth: 0,
        barPercentage: 1,
        categoryPercentage: 1,
        lkDistributionBar: {
          hexColor,
          theme,
          opacity: hovered === null || hovered === d.name ? 1 : BLUR_OPACITY,
          // Tint the hovered segment's body under the dots, same as `Histogram` — fading the
          // other segments alone gives no feedback in light mode, where the dots render at full
          // opacity. Painted by the plugin: Chart.js's own color parsing chokes on `color-mix`.
          hoverFill:
            hovered === d.name
              ? `color-mix(in srgb, rgb(from ${hexColor} r g b), ${bg} 60%)`
              : undefined,
        },
      };
    });

    const legendItems = entries.map(({ d, hexColor }) => ({
      name: d.name,
      color: hexColor,
      value: readableScalar(d),
      isHidden: hidden.has(d.name),
    }));

    return { datasets, legendItems, shownTotal };
  }, [data, theme, bg, order, colorNames, hovered, hidden]);

  if (total === 0) {
    return null;
  }

  // Every legend entry is a button that hides or shows its segment — the app's chart-legend
  // convention, and a real button, so the keyboard can reach it.
  const legendRow = (
    <ul
      aria-label="Chart legend"
      className="flex flex-wrap items-baseline gap-x-6 gap-y-2 select-none"
    >
      {legendItems.map((item) => (
        <li key={item.name} className="flex items-baseline">
          <button
            type="button"
            aria-pressed={!item.isHidden}
            onClick={(e) => toggleSegment(item.name, e.metaKey || e.ctrlKey)}
            className="flex cursor-pointer items-baseline gap-2 transition-opacity"
            style={{ opacity: hovered === null || hovered === item.name ? 1 : BLUR_OPACITY }}
            // A hidden segment is not in the bar, so there is nothing to highlight for it.
            onMouseOver={() => setHovered(item.isHidden ? null : item.name)}
            onMouseOut={() => setHovered(null)}
          >
            <span
              className={`rounded-px inline-block size-1.5 shrink-0 self-center ${
                item.isHidden ? 'bg-fg4' : ''
              }`}
              style={item.isHidden ? undefined : { backgroundColor: item.color }}
              aria-hidden
            />
            {legend === 'name-first' ? (
              <>
                <span
                  className={item.isHidden ? 'text-fg4 text-xs line-through' : 'text-fg2 text-xs'}
                >
                  {item.name}
                </span>
                <span className="text-fg1 text-xs font-medium tabular-nums">{item.value}</span>
              </>
            ) : (
              <span
                className={item.isHidden ? 'text-fg4 text-xs line-through' : 'text-fg3 text-xs'}
              >
                {item.value} {item.name}
              </span>
            )}
          </button>
        </li>
      ))}
      {legendAside !== undefined && <li className="ml-auto">{legendAside}</li>}
    </ul>
  );

  return (
    <div className="flex w-full flex-col gap-2">
      {legendPosition === 'above' && legendRow}
      <div
        className={`h-4 w-full ${
          onSegmentClick !== undefined && hovered !== null ? 'cursor-pointer' : ''
        }`}
        onMouseLeave={() => setHovered(null)}
      >
        {/* With every segment hidden there is nothing to draw; the box keeps the bar's height so
            re-showing one does not move the page. */}
        {datasets.length > 0 && (
          <Bar
            data={{ labels: [''], datasets }}
            options={{
              indexAxis: 'y',
              responsive: true,
              maintainAspectRatio: false,
              animation: false,
              layout: { padding: 0 },
              // Only the segment actually under the cursor counts as active, so
              // pointing at one doesn't highlight the whole stack.
              interaction: { mode: 'nearest', intersect: true },
              onHover: (_event, active) => {
                const index = active[0]?.datasetIndex;
                setHovered(index === undefined ? null : (datasets[index]?.label ?? null));
              },
              onClick:
                onSegmentClick &&
                ((_event, active) => {
                  const index = active[0]?.datasetIndex;
                  const name = index === undefined ? undefined : datasets[index]?.label;
                  if (name !== undefined) onSegmentClick(name);
                }),
              plugins: {
                legend: { display: false },
                tooltip: { enabled: false },
              },
              scales: {
                x: { stacked: true, display: false, max: shownTotal },
                y: { stacked: true, display: false },
              },
            }}
            plugins={[distributionBarPlugin]}
          />
        )}
      </div>
      {legendPosition === 'below' && legendRow}
    </div>
  );
}
