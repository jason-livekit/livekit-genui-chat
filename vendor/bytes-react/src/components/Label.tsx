'use client';

import * as React from 'react';
import { Label as LabelPrimitive } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../lib/utils';

const labelVariants = cva(
  'text-fg1 text-base text-xs leading-none font-normal font-semibold peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
);

/**
 * Radix label at extra-small size, semibold weight, `fg1` text. Pass
 * `htmlFor` matching the paired control's `id`. The `peer-disabled:` classes
 * dim the label automatically when rendered as a sibling of a control that
 * sets Tailwind's `peer` class — `Checkbox` and `Switch` do this, `Input`
 * does not.
 */
const Label = React.forwardRef<
  React.ComponentRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root> & VariantProps<typeof labelVariants>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root ref={ref} className={cn(labelVariants(), className)} {...props} />
));
Label.displayName = LabelPrimitive.Root.displayName;

export { Label };
