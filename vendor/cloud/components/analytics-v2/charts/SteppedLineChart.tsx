'use client';

import { LineChart } from './LineChart';

/**
 * A "roofline" variant of {@link LineChart}. Each value holds flat across its interval, then steps
 * to the next. Useful for bucketed time series (counts per hour) where interpolating between buckets
 * would be misleading.
 *
 * Every `LineChart` prop passes through unchanged. Defaults `stepped` to `'before'` (a data point
 * sits at the left edge of its step, matching a bucket spanning `[t, t + bucket]`) and highlights
 * the whole step column on hover.
 */
export function SteppedLineChart({
  stepped = 'before',
  ...props
}: React.ComponentProps<typeof LineChart>) {
  return <LineChart {...props} stepped={stepped} />;
}
