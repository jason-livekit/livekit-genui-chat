import { ArrowDownIcon, ArrowUpIcon, cn } from '@repo/bytes-react';

import { AnalyticsUnit_Type } from '@/gen/proto/cloud_analytics_pb';
import { readableNumber } from '@/lib/readable-values/readable-numbers';

/** How a figure moved against an earlier reading, and which way is the bad way. */
export interface StatDelta {
  /** Signed ratio against the earlier reading: `0.12` is 12% higher. */
  change: number;
  /**
   * `up` for a figure you want low (spend per unit, an error rate); `down` for one you want high
   * (traffic); `neither` for a figure with no verdict of its own — a total that tracks traffic
   * gets an arrow with no colour, and the per-unit figure beside it carries the alarm.
   */
  worseWhen: 'up' | 'down' | 'neither';
}

/**
 * Under a percent, this shows a percent — so it has to say which kind. Every delta is relative to
 * the earlier reading, never a difference in percentage points, so all of them read by one rule.
 */
const CHANGE = {
  unit: AnalyticsUnit_Type.Percent,
  formatOptions: { signDisplay: 'never' },
} as const;

/**
 * Under a percent of movement is not a direction: a session count is a HyperLogLog estimate carrying
 * about 1% of error, so anything inside that is the estimator moving, not the fleet.
 */
const FLAT = 0.01;

/**
 * Which way a figure moved and how far — the stat tiles' movement line and the agent roster's
 * footer draw the identical mark, so one shape means one thing wherever a delta appears. What it
 * is measured against is the caller's to state once, not per figure.
 */
export function DeltaMark(props: StatDelta & { className?: string }): React.JSX.Element {
  if (Math.abs(props.change) < FLAT) {
    // No arrow: a direction drawn on noise is the one part of this a reader would act on.
    return <span className={cn('text-fg4 tabular-nums', props.className)}>flat</span>;
  }
  const up = props.change > 0;
  const Arrow = up ? ArrowUpIcon : ArrowDownIcon;
  const verdict =
    props.worseWhen === 'neither'
      ? 'text-fg4'
      : up === (props.worseWhen === 'up')
        ? 'text-fgSerious1'
        : 'text-fgSuccess';
  return (
    <span className={cn('flex items-center gap-0.5 tabular-nums', verdict, props.className)}>
      <Arrow className="size-3 flex-none" />
      {readableNumber(Math.abs(props.change), CHANGE)}
    </span>
  );
}
