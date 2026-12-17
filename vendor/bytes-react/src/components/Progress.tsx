'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Progress as ProgressPrimitive } from 'radix-ui';

import { cn } from '../lib/utils';

const progressVariants = cva('bg-bg3 relative w-full overflow-hidden rounded-full', {
  variants: {
    size: {
      sm: 'h-1',
      md: 'h-1.5',
      lg: 'h-2',
    },
  },
  defaultVariants: {
    size: 'md',
  },
});

const progressIndicatorVariants = cva(
  [
    'size-full flex-1 rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none',
    // With no value Radix marks the track indeterminate; the bar then slides instead of filling.
    'data-[state=indeterminate]:animate-progress-indeterminate data-[state=indeterminate]:w-2/5',
    'data-[state=indeterminate]:motion-reduce:animate-none',
  ],
  {
    variants: {
      variant: {
        accent: 'bg-fgAccentPrimary1',
        success: 'bg-fgSuccess',
        warning: 'bg-fgModerate',
        error: 'bg-fgSerious1',
      },
    },
    defaultVariants: {
      variant: 'accent',
    },
  },
);

export const PROGRESS_VARIANTS: Exclude<
  VariantProps<typeof progressIndicatorVariants>['variant'],
  null | undefined
>[] = ['accent', 'success', 'warning', 'error'] as const;

export interface ProgressProps
  extends
    React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>,
    VariantProps<typeof progressVariants>,
    VariantProps<typeof progressIndicatorVariants> {
  /** Class names applied to the filled bar rather than the track. */
  indicatorClassName?: string;
}

/**
 * A determinate or indeterminate progress bar.
 *
 * Pass `value` (0–`max`) to show how far along a task is. Omit it, or pass `null`, for work of
 * unknown length — the bar then slides continuously instead of filling.
 *
 * Progress reports work that is happening. For a quota or a capacity reading, which describes a
 * measurement rather than progress, use a `meter` instead.
 *
 * The bar has no visible label, so give it an accessible name with `aria-label` or
 * `aria-labelledby`, and pass `getValueLabel` when a percentage isn't the right thing to announce.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/progress}
 */
const Progress = React.forwardRef<React.ComponentRef<typeof ProgressPrimitive.Root>, ProgressProps>(
  ({ className, indicatorClassName, size, variant, value, max = 100, ...props }, ref) => (
    <ProgressPrimitive.Root
      ref={ref}
      data-slot="progress"
      value={value}
      max={max}
      className={cn(progressVariants({ size }), className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn(progressIndicatorVariants({ variant }), indicatorClassName)}
        style={
          // Radix leaves positioning to the consumer. A transform keeps the fill on the compositor,
          // and is skipped entirely while indeterminate so it can't fight the keyframes.
          value === null || value === undefined
            ? undefined
            : {
                transform: `translateX(-${100 - (Math.min(Math.max(value, 0), max) / max) * 100}%)`,
              }
        }
      />
    </ProgressPrimitive.Root>
  ),
);
Progress.displayName = 'Progress';

export { Progress };
