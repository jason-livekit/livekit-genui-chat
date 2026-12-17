import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../lib/utils';

const kbdVariants = cva(
  [
    'bg-bg3 text-fg2 inline-flex items-center justify-center rounded-sm',
    'font-mono font-medium whitespace-nowrap select-none',
    // Square-ish for a single glyph, but free to grow for word keys like Esc or Enter.
    'px-1',
  ],
  {
    variants: {
      size: {
        sm: 'h-4 min-w-4 text-[0.625rem]',
        md: 'h-5 min-w-5 text-xs',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
);

export const KBD_SIZES: Exclude<VariantProps<typeof kbdVariants>['size'], null | undefined>[] = [
  'sm',
  'md',
] as const;

export interface KbdProps
  extends React.HTMLAttributes<HTMLElement>, VariantProps<typeof kbdVariants> {}

/**
 * A single key rendered as a keycap.
 *
 * Use Kbd where a shortcut is the subject — documentation, an empty state, a tooltip, a command
 * palette row. Menu components deliberately do *not* use it: `DropdownMenuShortcut` and its
 * ContextMenu and Menubar equivalents render a quiet inline hint instead, because a row of keycaps
 * inside a menu competes with the item labels.
 *
 * Renders a `kbd` element, so the shortcut is conveyed semantically rather than only visually.
 * Combine several with `KbdGroup`.
 */
const Kbd = React.forwardRef<HTMLElement, KbdProps>(({ className, size, ...props }, ref) => (
  <kbd ref={ref} data-slot="kbd" className={cn(kbdVariants({ size }), className)} {...props} />
));
Kbd.displayName = 'Kbd';

export type KbdGroupProps = React.HTMLAttributes<HTMLElement>;

/**
 * A chord of keys, such as `⌘` `K`.
 *
 * Wraps the set in its own `kbd` so assistive technology announces one shortcut rather than a run of
 * unrelated keys.
 */
const KbdGroup = React.forwardRef<HTMLElement, KbdGroupProps>(({ className, ...props }, ref) => (
  <kbd
    ref={ref}
    data-slot="kbd-group"
    className={cn('inline-flex items-center gap-1', className)}
    {...props}
  />
));
KbdGroup.displayName = 'KbdGroup';

export { Kbd, KbdGroup };
