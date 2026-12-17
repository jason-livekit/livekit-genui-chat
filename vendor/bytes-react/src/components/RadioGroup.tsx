'use client';

import * as React from 'react';
import { RadioGroup as RadioGroupPrimitive } from 'radix-ui';

import { cn } from '../lib/utils';

export type RadioGroupProps = React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>;

/**
 * A set of radio buttons where exactly one option can be selected.
 *
 * Arrow keys move between items and select as they go, so the group is a single tab stop — that is
 * the expected behaviour for radios, and it differs from ToggleGroup, where arrows only move focus.
 *
 * Use Checkbox when options aren't mutually exclusive, and Select when the list is long enough that
 * showing every option at once is impractical.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/radio-group}
 */
const RadioGroup = React.forwardRef<
  React.ComponentRef<typeof RadioGroupPrimitive.Root>,
  RadioGroupProps
>(({ className, ...props }, ref) => (
  <RadioGroupPrimitive.Root
    ref={ref}
    data-slot="radio-group"
    className={cn('grid gap-2 data-[orientation=horizontal]:grid-flow-col', className)}
    {...props}
  />
));
RadioGroup.displayName = 'RadioGroup';

export type RadioGroupItemProps = React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item>;

/**
 * A single radio button. It renders only the control, so pair it with a `Label` whose `htmlFor`
 * matches the item's `id` — an unlabelled radio has no accessible name.
 *
 * Matches `Checkbox` at 16px with a `separator2` border, filling with `fgAccentPrimary1` when
 * selected; only the shape differs.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/radio-group#item}
 */
const RadioGroupItem = React.forwardRef<
  React.ComponentRef<typeof RadioGroupPrimitive.Item>,
  RadioGroupItemProps
>(({ className, ...props }, ref) => (
  <RadioGroupPrimitive.Item
    ref={ref}
    data-slot="radio-group-item"
    className={cn(
      'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 focus-visible:ring-1 focus-visible:ring-offset-2 focus-visible:outline-hidden',
      'border-separator2 peer size-4 shrink-0 rounded-full border disabled:cursor-not-allowed disabled:opacity-50',
      'data-[state=checked]:bg-fgAccentPrimary1 data-[state=checked]:border-fgAccentPrimary1',
      className,
    )}
    {...props}
  >
    <RadioGroupPrimitive.Indicator className="flex size-full items-center justify-center">
      {/* A knocked-out dot on the accent fill, mirroring the checkmark Checkbox draws in `bg0`. */}
      <span aria-hidden className="bg-bg0 block size-1.5 rounded-full" />
    </RadioGroupPrimitive.Indicator>
  </RadioGroupPrimitive.Item>
));
RadioGroupItem.displayName = 'RadioGroupItem';

export { RadioGroup, RadioGroupItem };
