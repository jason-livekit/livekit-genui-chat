import * as React from 'react';

import { cn } from '../lib/utils';

const BAR_BASE = 'rounded-px relative block h-[0.8em] w-[1.5px] shrink-0';
const DEFAULT_PULSE_COLOR = 'bg-fgSerious2';

export interface ValueDecoratorProps extends React.HTMLAttributes<HTMLSpanElement> {
  /**
   * Tailwind `bg-*` class for the bar. Any background token is valid.
   */
  color: string;
  /**
   * Cross-fades the bar between `color` and `pulseColor`. Defaults to `false`.
   */
  shouldPulse?: boolean;
  /**
   * Tailwind `bg-*` class the bar transitions to while pulsing. Defaults to `bg-fgSerious2`
   * (the critical pair with `fgSerious1`). Ignored unless `shouldPulse` is true.
   */
  pulseColor?: string;
  /**
   * Tailwind classes merged onto the bar itself (not the wrapper), so callers can override its
   * size and shape — e.g. `h-5 w-1 rounded-full` for a taller pill. The pulse overlay inherits the
   * bar's radius, so a rounded bar still pulses cleanly.
   */
  barClassName?: string;
}

const ValueDecorator = React.forwardRef<HTMLSpanElement, ValueDecoratorProps>(
  (
    { className, color, shouldPulse = false, pulseColor, barClassName, children, ...props },
    ref,
  ) => {
    const toColor = pulseColor ?? DEFAULT_PULSE_COLOR;

    return (
      <span
        ref={ref}
        className={cn('inline-flex items-center gap-1.5 whitespace-nowrap', className)}
        {...props}
      >
        <span aria-hidden className={cn(BAR_BASE, color, barClassName)}>
          {shouldPulse ? (
            <span
              className={cn(
                'absolute inset-0 rounded-[inherit] motion-reduce:hidden',
                toColor,
                'animate-value-decorator-pulse',
              )}
            />
          ) : null}
        </span>
        {children}
      </span>
    );
  },
);
ValueDecorator.displayName = 'ValueDecorator';

export { ValueDecorator };
