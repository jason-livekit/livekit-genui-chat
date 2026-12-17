'use client';

import { colorForTheme, secondaryChartColorName } from '@repo/bytes-core/colors/two-face-colors';
import { cn, useTheme } from '@repo/bytes-react';

import type { AnalyticsScalarData } from '@/gen/proto/cloud_analytics_pb';
import { readableScalar } from '@/lib/readable-values/readable-scalar';
import type { LegendItemExtended } from './HtmlLegend';

/**
 * Per-series figures above a multi-series plot. Clicking a figure hides or shows that
 * series; cmd/ctrl-click isolates it — the same interaction as a chart legend, so the
 * summaries can replace the legend rather than sit beside it.
 *
 * Each figure comes straight from its series' own summary — the caller hands one scalar per
 * series. The chart never sums the plotted points into a figure: the sessions-served series
 * overlap (a session can use both agents and telephony, or neither), so a total can only be
 * an independent dataset the backend computed, not something the lines on screen add up to.
 */
export function SeriesSummaries(props: {
  legendItems: LegendItemExtended[];
  visibleLabels: string[];
  summaries: Record<string, AnalyticsScalarData>;
  highlightedLabel?: string;
  onHoverSeries?: (label: string | undefined) => void;
  onToggleSeries: (label: string, isolate: boolean) => void;
  labelClassNameBySeries?: Record<string, string>;
}) {
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'light' ? 'light' : 'dark';
  const shown = props.legendItems.filter((item) => item.text !== undefined);

  if (shown.length === 0) {
    return null;
  }

  return (
    <ul
      aria-label="Series summaries"
      className="@container flex w-full items-start justify-evenly gap-4 px-4"
    >
      {shown.map((item) => {
        const label = item.text;
        if (label === undefined) {
          return null;
        }
        const isVisible = props.visibleLabels.includes(label);
        const labelClass = props.labelClassNameBySeries?.[label];
        // Colour from the token, not `item.color`: the legend copies the canvas stroke, which
        // includes the hover fade, and stacking that under `opacity-30` would wash the figure out.
        const figureColor =
          item.colorName !== undefined ? colorForTheme(item.colorName, theme) : item.color;
        const labelColor =
          item.colorName !== undefined
            ? colorForTheme(secondaryChartColorName(item.colorName), theme)
            : item.color;
        return (
          <li
            key={label}
            className={cn(
              'flex min-w-0 flex-col items-center transition-opacity',
              props.highlightedLabel !== undefined &&
                props.highlightedLabel !== label &&
                'opacity-30',
            )}
          >
            <button
              type="button"
              aria-pressed={isVisible}
              className="focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 flex min-w-0 cursor-pointer flex-col items-center rounded-sm outline-hidden focus-visible:ring-1 focus-visible:ring-offset-2"
              onClick={(event) => props.onToggleSeries(label, event.metaKey || event.ctrlKey)}
              onMouseEnter={() => props.onHoverSeries?.(label)}
              onMouseLeave={() => props.onHoverSeries?.(undefined)}
            >
              <span
                className={cn(
                  'ph-no-capture text-xl leading-tight @sm:text-3xl',
                  !isVisible && 'text-fg4',
                )}
                style={isVisible ? { color: figureColor } : undefined}
              >
                {readableScalar(props.summaries[label], {
                  numberFormatOptions: {
                    formatOptions: { notation: 'standard', unitDisplay: 'short' },
                  },
                })}
              </span>
              <span
                className={cn(
                  'max-w-full truncate text-base',
                  isVisible ? undefined : 'text-fg4 line-through',
                  labelClass,
                )}
                style={labelClass === undefined && isVisible ? { color: labelColor } : undefined}
              >
                {label}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
