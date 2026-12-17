'use client';

import * as React from 'react';
import { Slider as SliderPrimitive } from 'radix-ui';

import { cn } from '../lib/utils';

export interface SliderProps extends React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> {
  /** Class names applied to the track rather than the root. */
  trackClassName?: string;
  /** Class names applied to the filled range rather than the track. */
  rangeClassName?: string;
  /** Class names applied to every thumb. */
  thumbClassName?: string;
}

/**
 * A draggable control for choosing a value, or a range, from a continuous scale.
 *
 * Pass an array to `value` or `defaultValue` to get a range — a thumb is rendered per entry, so the
 * thumb count always matches the value rather than needing to be declared separately.
 *
 * Each thumb is its own tab stop. Arrow keys move by `step`, Page Up and Page Down move by a larger
 * jump, and Home and End go to the ends. Thumbs carry no visible label, so name the slider with
 * `aria-label` or `aria-labelledby`.
 *
 * Use Slider when the exact number matters less than the relative position; use an `Input` of type
 * number when someone needs to type a precise value.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/slider}
 */
const Slider = React.forwardRef<React.ComponentRef<typeof SliderPrimitive.Root>, SliderProps>(
  (
    {
      className,
      trackClassName,
      rangeClassName,
      thumbClassName,
      value,
      defaultValue,
      min = 0,
      max = 100,
      orientation = 'horizontal',
      ...props
    },
    ref,
  ) => {
    // Radix expects one Thumb per value, so derive the count from whichever value is in play
    // instead of asking the caller to keep a separate prop in sync.
    const thumbValues = value ?? defaultValue ?? [min];
    const isVertical = orientation === 'vertical';

    return (
      <SliderPrimitive.Root
        ref={ref}
        data-slot="slider"
        value={value}
        defaultValue={defaultValue}
        min={min}
        max={max}
        orientation={orientation}
        className={cn(
          'relative flex touch-none items-center select-none data-disabled:opacity-50',
          isVertical ? 'h-44 w-auto flex-col' : 'w-full',
          className,
        )}
        {...props}
      >
        <SliderPrimitive.Track
          data-slot="slider-track"
          className={cn(
            'bg-bg3 relative grow overflow-hidden rounded-full',
            isVertical ? 'h-full w-1.5' : 'h-1.5 w-full',
            trackClassName,
          )}
        >
          <SliderPrimitive.Range
            data-slot="slider-range"
            className={cn(
              'bg-fgAccentPrimary1 absolute rounded-full',
              isVertical ? 'w-full' : 'h-full',
              rangeClassName,
            )}
          />
        </SliderPrimitive.Track>
        {thumbValues.map((_, index) => (
          <SliderPrimitive.Thumb
            // Thumbs are positional and interchangeable, so the index is the only stable identity.
            key={index}
            data-slot="slider-thumb"
            className={cn(
              'border-fgAccentPrimary1 bg-bg1 block size-4 shrink-0 rounded-full border-2 transition-colors',
              'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 focus-visible:ring-1 focus-visible:ring-offset-2 focus-visible:outline-hidden',
              'hover:bg-bgAccentPrimary2 disabled:pointer-events-none',
              thumbClassName,
            )}
          />
        ))}
      </SliderPrimitive.Root>
    );
  },
);
Slider.displayName = 'Slider';

export { Slider };
