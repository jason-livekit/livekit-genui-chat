'use client';

import * as React from 'react';
import { cn, SquareDotsPattern } from '@repo/bytes-react';

/**
 * Fill color for the dotted "trough" pattern behind the bar. Hoisted to module scope because it
 * never changes across renders or states — keeping it out of the JSX lets React Compiler treat the
 * trough overlay as a fully stable subtree.
 */
const TROUGH_PATTERN_FILL = 'oklch(var(--lk-color-fg4) / 1)';

/**
 * Visual / text styles per state.
 *
 * The bar uses the strong `fg*` tokens (rendered as a 1.5px right border) while the dotted fill
 * uses the same color at 80% opacity. Labels reuse the same state color so the indicator and the
 * label always agree.
 */
const STATE_VARIANTS = {
  optimum: {
    barClassName: 'bg-fgAccentPrimary1 border-fgAccentPrimary1',
    barFill: 'oklch(var(--lk-color-fgAccentPrimary1) / 1)',
    labelClassName: 'text-fg3',
  },
  warning: {
    barClassName: 'bg-fgModerate border-fgModerate',
    barFill: 'oklch(var(--lk-color-fgModerate) / 1)',
    labelClassName: 'text-fgModerate',
  },
  alarm: {
    barClassName: 'bg-fgSerious1 border-fgSerious1',
    barFill: 'oklch(var(--lk-color-fgSerious1) / 1)',
    labelClassName: 'text-fgSerious1',
  },
} as const;

type UsageState = keyof typeof STATE_VARIANTS;

/**
 * Width of the percentage label in characters. `100%` is the widest it gets, so
 * padding every value to four keeps the `|` separator — and the ratio after it —
 * on the same vertical line down a table column.
 *
 * Padded with a no-break space rather than sized with a CSS `4ch` box because
 * the label carries `tracking-wider`: letter-spacing is added per character and
 * `ch` does not account for it, so a four-character box would be narrower than
 * the four characters it holds. In a monospace face the pad character advances
 * the same width as a digit and takes the same letter-spacing, so the label is
 * exactly four cells wide whatever the value.
 */
const PERCENT_LABEL_WIDTH = 4;
const PERCENT_LABEL_PAD = '\u00a0';

export interface UsageIndicatorProps {
  /**
   * Current value on the `min`..`max` scale. Same semantics as the underlying `<meter>` element —
   * pass either a ratio (e.g. `0.7` with default `max={1}`) or a raw count (e.g. `149` with
   * `max={150}`). When `showAbsoluteValue` is on, the raw form is what gets rendered.
   */
  value: number;
  /** Lower bound. Defaults to `0`. */
  min?: number;
  /** Upper bound. Defaults to `1`. */
  max?: number;
  /**
   * Threshold below which the bar is "optimum". Same units as `value`. Defaults to `max` (state is
   * always "optimum" until you opt in).
   */
  low?: number;
  /**
   * Threshold at/above which the bar is in the "alarm" state. Same units as `value`. Defaults to
   * `max`.
   */
  high?: number;
  /**
   * Sweet-spot point. When `low < optimum < high`, the indicator flips into "midrange optimum"
   * mode: values in [low, high) are optimum and values outside are warning/alarm. Defaults to
   * `low`, i.e. ramp-up mode (the common quota / load case).
   */
  optimum?: number;

  /** Bar shape. `default` is the 12px dotted bar, `compact` is a thin 6px filled bar. */
  variant?: 'default' | 'compact';

  /** Render the computed percentage label (e.g. "99%") next to the bar. */
  showPercentage?: boolean;
  /**
   * Render the absolute ratio (e.g. "149/150") next to the bar using the raw `value` and `max`.
   * Override the formatting with `formatValue` (per-scalar) or `formatPair` (fraction-aware,
   * e.g. produces "1MB/4GB" with shared unit cleanup).
   */
  showAbsoluteValue?: boolean;
  /**
   * Formatter for the absolute-value label. Receives the raw number and returns its display
   * form. Defaults to `Math.round(v).toString()`. Ignored when `formatPair` is provided.
   */
  formatValue?: (value: number) => string;
  /**
   * Fraction-aware formatter that receives both `value` and `max` and returns the full
   * `count/total` string (slash included). Use this when you want a single formatter call so
   * shared units / compact symbols can be cleaned up across the pair — for example
   * `readableNumber({ count: 1_000_000n, total: 4_000_000_000n }, { unit: Bytes })` collapses to
   * `1MB/4GB` rather than `1MB / 4GB` or `1M/4GB`. Wins over `formatValue` when present.
   */
  formatPair?: (value: number, max: number) => string;
  /**
   * `title` for the absolute-value label — typically the full, non-abbreviated
   * form shown on hover when the label itself is abbreviated.
   */
  valueTitle?: string;

  /** Extra content rendered after the labels (e.g. a unit suffix or a custom badge). */
  children?: React.ReactNode;

  /** Class on the outer wrapper (flex row). */
  className?: string;
  /**
   * Class on the bar element. Use to constrain the bar width (e.g. `w-[60px] flex-none`) when you
   * want a tight inline layout instead of the default full-width bar.
   */
  barClassName?: string;

  /** Forwarded to the screen-reader-only `<meter>` element. */
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

export function UsageIndicator(props: UsageIndicatorProps) {
  const min = props.min ?? 0;
  const max = props.max ?? 1;
  const variant = props.variant ?? 'default';
  const low = props.low ?? max;
  const optimum = props.optimum ?? low;
  const high = props.high ?? max;
  const formatValue = props.formatValue ?? defaultFormatValue;

  const state = getUsageState({ value: props.value, low, high, optimum });
  const variantStyles = STATE_VARIANTS[state];

  // Stable, SSR-safe id used to scope the SVG <pattern> definitions so multiple indicators on the
  // same page do not collide.
  const patternId = React.useId();

  // Guard against zero/negative ranges so the indicator collapses gracefully instead of producing
  // NaN widths.
  const range = max - min;
  const fillPercent = range > 0 ? ((props.value - min) * 100) / range : 0;
  const clampedPercent = Math.min(Math.max(fillPercent, 0), 100);
  const percentLabel = Math.round(clampedPercent);

  const hasLabels = props.showPercentage === true || props.showAbsoluteValue === true;

  return (
    // Layout note: `justify-between gap-3` is preserved from the original component so existing
    // consumers (table cells passing a `children` label) render identically. When using the
    // built-in labels with the figma "bar + ratio" layout, constrain the wrapper width (e.g.
    // `className="w-fit"`) so the labels pack tight against the bar instead of being pushed apart.
    <div className={cn('flex items-center justify-between gap-3', props.className)}>
      <div
        className={cn(
          'relative h-3 w-full',
          {
            'text-bg3': variant === 'default',
            'bg-bg3 h-1.5 overflow-clip rounded p-0.5': variant === 'compact',
          },
          props.barClassName,
        )}
      >
        {variant === 'default' ? <TroughOverlay patternId={`${patternId}-bg`} /> : null}
        <div
          style={{ width: `${clampedPercent}%` }}
          className={cn('relative z-1 h-full', variantStyles.barClassName, {
            'rounded-px border-r-[1.5px] bg-transparent': variant === 'default',
            rounded: variant === 'compact',
          })}
        >
          {variant === 'default' ? (
            <FillOverlay patternId={`${patternId}-fill`} color={variantStyles.barFill} />
          ) : null}
        </div>
      </div>

      {hasLabels ? (
        <p
          className={cn(
            'font-mono text-[10px] tracking-wider uppercase whitespace-nowrap',
            variantStyles.labelClassName,
          )}
        >
          {props.showPercentage === true ? (
            <span>{`${percentLabel}%`.padStart(PERCENT_LABEL_WIDTH, PERCENT_LABEL_PAD)}</span>
          ) : null}
          {props.showPercentage === true && props.showAbsoluteValue === true ? (
            <>
              {' '}
              <span className="text-separator1">|</span>{' '}
            </>
          ) : null}
          {props.showAbsoluteValue === true ? (
            <span title={props.valueTitle}>
              {props.formatPair !== undefined
                ? props.formatPair(props.value, max)
                : `${formatValue(props.value)}/${formatValue(max)}`}
            </span>
          ) : null}
        </p>
      ) : null}

      {props.children}

      <meter
        className="sr-only"
        id={props.id}
        aria-label={props['aria-label']}
        aria-labelledby={props['aria-labelledby']}
        value={props.value}
        min={min}
        max={max}
        low={props.low}
        high={props.high}
        optimum={props.optimum}
      />
    </div>
  );
}

/**
 * Dotted-pattern trough rendered behind the bar fill. The fill color is a module constant, so the
 * only prop that varies between instances is `patternId` — which itself is stable for the lifetime
 * of a single indicator (it comes from `React.useId()`). The end result: this component renders
 * once per instance and is then skipped by React's reconciler on every subsequent render of the
 * parent, including value updates that drive most re-renders of `UsageIndicator`.
 */
function TroughOverlay(props: { patternId: string }) {
  return (
    <svg className="absolute inset-0" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <SquareDotsPattern id={props.patternId} fill={TROUGH_PATTERN_FILL} />
      <rect fill={`url(#${props.patternId})`} stroke="none" width="100%" height="100%" />
    </svg>
  );
}

/**
 * Dotted-pattern overlay drawn on top of the colored fill bar. Re-renders only when the state
 * crosses a threshold (and `color` flips), not on every `value` change.
 */
function FillOverlay(props: { patternId: string; color: string }) {
  return (
    <svg className="opacity-80" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
      <SquareDotsPattern id={props.patternId} fill={props.color} />
      <rect fill={`url(#${props.patternId})`} stroke="none" width="100%" height="100%" />
    </svg>
  );
}

function defaultFormatValue(value: number): string {
  return Math.round(value).toString();
}

function getUsageState(input: {
  value: number;
  low: number;
  high: number;
  optimum: number;
}): UsageState {
  // Two modes, matching the HTML `<meter>` spec:
  //   - "midrange optimum" — when optimum sits strictly between low and high, in-range values are
  //     optimum and out-of-range values are warning/alarm.
  //   - "ramp-up" — the common quota case where higher values mean worse (>= high is alarm).
  const isMidrangeOptimum = input.optimum > input.low && input.optimum < input.high;
  if (isMidrangeOptimum) {
    if (input.value >= input.low && input.value < input.high) {
      return 'optimum';
    }
    if (input.value < input.low) {
      return 'warning';
    }
    return 'alarm';
  }

  if (input.value <= input.low) {
    return 'optimum';
  }
  if (input.value >= input.high) {
    return 'alarm';
  }
  return 'warning';
}
