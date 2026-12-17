'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Toggle as TogglePrimitive } from 'radix-ui';

import { cn } from '../lib/utils';

/**
 * Two-state button styling. Exported so `ToggleGroup` items render identically to a standalone
 * `Toggle`.
 *
 * Hover and pressed share one `bgAccentPrimary2` fill, so the control stays on-brand instead of
 * going grey on hover, and hovering an already-pressed toggle doesn't shift colour. What separates
 * the two is the label and the glyph: pressed turns the label `fgAccentPrimary1` and swaps the
 * outlined icon for its filled twin.
 *
 * Only `outline` picks up the matching `separatorAccentPrimary` edge; `ghost` stays borderless in
 * every state.
 */
export const toggleVariants = cva(
  [
    'group relative inline-flex items-center justify-center gap-2 whitespace-nowrap select-none',
    'rounded border font-sans transition-all',
    'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 focus-visible:ring-1 focus-visible:ring-offset-2 focus-visible:outline-hidden',
    'active:scale-[99%]',
    'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60',
    '[&_svg]:shrink-0',
    // Hover and pressed share one accent fill, so hovering a pressed toggle doesn't shift colour
    // and hovering an unpressed one previews the accent rather than going grey.
    'hover:bg-bgAccentPrimary2 data-[state=on]:bg-bgAccentPrimary2',
    // Only the label and icon distinguish hovered-but-off from pressed: pressed turns the label
    // accent and swaps the outlined glyph for its filled twin.
    'data-[state=on]:text-fgAccentPrimary1',
  ],
  {
    variants: {
      variant: {
        // Borderless in every state, pressed included — the accent fill carries the selection.
        ghost: 'text-fg1 border-transparent bg-transparent',
        outline:
          'border-separator1 bg-bg1 text-fg1 hover:border-separatorAccentPrimary data-[state=on]:border-separatorAccentPrimary',
      },
      size: {
        sm: 'h-7 px-3 py-1 text-xs font-semibold [&_svg]:size-3',
        lg: 'h-9 px-3 py-2 text-base font-semibold [&_svg]:size-4',
        'icon-sm': 'inline-grid size-7 place-items-center p-0 [&_svg]:size-3',
        'icon-lg': 'inline-grid size-9 place-items-center p-0 [&_svg]:size-4',
      },
    },
    defaultVariants: {
      variant: 'ghost',
      size: 'sm',
    },
  },
);

export const TOGGLE_VARIANTS: Exclude<
  VariantProps<typeof toggleVariants>['variant'],
  null | undefined
>[] = ['ghost', 'outline'] as const;

export const TOGGLE_SIZES: Exclude<
  VariantProps<typeof toggleVariants>['size'],
  null | undefined
>[] = ['sm', 'lg', 'icon-sm', 'icon-lg'] as const;

export interface ToggleProps
  extends
    React.ComponentPropsWithoutRef<typeof TogglePrimitive.Root>,
    VariantProps<typeof toggleVariants> {
  /** Icon shown while the toggle is off. Use the outlined glyph from `central-line`. */
  icon?: React.ReactNode;
  /**
   * Icon shown while the toggle is pressed. Use the filled `central-solid` twin of `icon` — a
   * pressed toggle reads as filled across the system. Nearly every line icon has one, named with a
   * `Solid` suffix (`MicrophoneIcon` → `MicrophoneSolidIcon`).
   */
  pressedIcon?: React.ReactNode;
}

/**
 * A button that stays pressed. Unlike `Switch`, which sets a setting on or off, `Toggle` applies a
 * state to something the user has selected — bold on a text run, a filter on a list.
 *
 * Icon-only toggles need an accessible name: pass `aria-label`.
 *
 * Both icons render and CSS swaps them on `data-state`, so the pair works for uncontrolled toggles
 * without the caller mirroring the pressed state.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/toggle}
 */
const Toggle = React.forwardRef<React.ComponentRef<typeof TogglePrimitive.Root>, ToggleProps>(
  ({ className, variant, size, icon, pressedIcon, children, ...props }, ref) => (
    <TogglePrimitive.Root
      ref={ref}
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size }), className)}
      {...props}
    >
      {icon && (
        <span
          data-slot="toggle-icon"
          className={cn('contents', pressedIcon && 'group-data-[state=on]:hidden')}
        >
          {icon}
        </span>
      )}
      {pressedIcon && (
        <span data-slot="toggle-icon-pressed" className="hidden group-data-[state=on]:contents">
          {pressedIcon}
        </span>
      )}
      {children}
    </TogglePrimitive.Root>
  ),
);
Toggle.displayName = 'Toggle';

export { Toggle };
