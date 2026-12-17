'use client';

import * as React from 'react';
import { cn, SquareDotsPattern } from '@repo/bytes-react';

export interface TestResultIndicatorProps extends React.ComponentPropsWithoutRef<'div'> {
  /** Number of successful results. */
  count: number;
  /** Total number of results, including any pending ones. */
  total: number;
  /**
   * Results with no outcome yet — scenarios still pending or running, or ones that
   * will never be scored (cancelled). Rendered as a neutral tail so an in-flight
   * run's bar doesn't stretch its few scored results to the full width, where the
   * undecided share reads as passed. Failed results are the remainder:
   * `total - count - pendingCount`.
   */
  pendingCount?: number;
}

/**
 * Horizontal segmented pass/fail bar. Renders a neutral track when `total` is
 * zero, so callers can pass empty data directly — no external zero-guard needed
 * (though some call sites still prefer their own empty state, e.g. NoContentCell).
 */
export function TestResultIndicator({
  className,
  children,
  count,
  total,
  pendingCount = 0,
  ...props
}: TestResultIndicatorProps) {
  const nonce = React.useId();

  const hasResults = total > 0;
  const successRatio = hasResults ? Math.min(count / total, 1) : 0;
  const pendingRatio = hasResults ? Math.min(pendingCount / total, 1 - successRatio) : 0;
  const failRatio = Math.max(1 - successRatio - pendingRatio, 0);
  const successWidth = `${successRatio * 100}%`;
  const failWidth = `${failRatio * 100}%`;
  const pendingWidth = `${pendingRatio * 100}%`;

  const failCount = Math.max(total - count - pendingCount, 0);
  const title =
    pendingCount > 0
      ? `${count} passed, ${failCount} failed, ${pendingCount} pending`
      : `${count} passed, ${failCount} failed`;

  return (
    <div className={cn('flex items-center justify-between gap-3', className)} {...props}>
      <div className="relative h-3 w-full" title={title}>
        {!hasResults ? (
          // Empty (no results) — neutral track so the bar doesn't read as all-failed.
          <div className="bg-bg3 absolute inset-0" />
        ) : (
          <>
            {/* Success (left) portion */}
            {successRatio > 0 && (
              <div
                className="border-fgSuccess absolute inset-y-0 left-0 z-1 border-r-[1.5px]"
                style={{ width: successWidth }}
              >
                <svg
                  className="absolute inset-0"
                  width="100%"
                  height="100%"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <SquareDotsPattern
                    id={`test-result-success-${nonce}`}
                    fill="oklch(var(--lk-color-fgSuccess) / 1)"
                  />
                  <rect
                    fill={`url(#test-result-success-${nonce})`}
                    stroke="none"
                    width="100%"
                    height="100%"
                  />
                </svg>
              </div>
            )}
            {/*
             * Fail portion, after the success one. Without pending results its width
             * reaches the right edge, and the zero-width case keeps painting the red
             * boundary tick callers rely on; with them, a zero-width fail segment is
             * dropped so its tick can't claim a failure at the scored/pending seam.
             */}
            {(failRatio > 0 || pendingRatio === 0) && (
              <div
                className="border-fgSerious1 absolute inset-y-0 border-r-[1.5px]"
                style={{ left: successWidth, width: failWidth }}
              >
                <svg
                  className="absolute inset-0"
                  width="100%"
                  height="100%"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <SquareDotsPattern
                    id={`test-result-fail-${nonce}`}
                    fill="oklch(var(--lk-color-fgSerious1) / 0.8)"
                  />
                  <rect
                    fill={`url(#test-result-fail-${nonce})`}
                    stroke="none"
                    width="100%"
                    height="100%"
                  />
                </svg>
              </div>
            )}
            {/* Pending (right) portion — the same neutral track as the empty bar. */}
            {pendingRatio > 0 && (
              <div className="bg-bg3 absolute inset-y-0 right-0" style={{ width: pendingWidth }} />
            )}
          </>
        )}
      </div>
      {children}
    </div>
  );
}
