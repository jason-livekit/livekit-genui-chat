import * as React from 'react';

import { cn } from '../lib/utils';

/**
 * De-emphasized placeholder for a missing value — an em dash in `fg4`. Use wherever a table
 * cell, detail field, or similar slot has no data, so empty state renders consistently.
 */
const EmptyValue = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
  ({ className, title = 'No data for this field.', 'aria-label': ariaLabel, ...props }, ref) => (
    <span
      ref={ref}
      className={cn('text-fg4', className)}
      title={title}
      aria-label={ariaLabel ?? title}
      {...props}
    >
      —
    </span>
  ),
);
EmptyValue.displayName = 'EmptyValue';

export { EmptyValue };
