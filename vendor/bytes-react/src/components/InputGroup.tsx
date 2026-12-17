'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../lib/utils';
import { Button, type ButtonProps } from './Button';

/**
 * An input with leading or trailing content — an icon, a unit, a button — presented as one control.
 *
 * The group owns the border, fill, and focus ring; the field inside is stripped of its own so the
 * two never draw competing outlines. Clicking anywhere in the group focuses the field, including the
 * padding around it, so the whole thing behaves like a single input.
 *
 * Use `InputGroupInput` or `InputGroupTextarea` rather than `Input` or `Textarea` — they are the
 * same controls with their chrome removed.
 */
const InputGroup = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, onMouseDown, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="input-group"
      role="group"
      className={cn(
        'border-separator2 bg-bg1 group/input-group relative flex w-full items-center rounded border transition-colors',
        'has-[[data-slot=input-group-control]:focus-visible]:ring-fgAccentPrimary1 has-[[data-slot=input-group-control]:focus-visible]:ring-offset-bg1 has-[[data-slot=input-group-control]:focus-visible]:ring-1 has-[[data-slot=input-group-control]:focus-visible]:ring-offset-2',
        'has-[[data-slot=input-group-control]:read-only]:bg-bg2',
        'has-[[data-slot=input-group-control]:disabled]:border-separator1 has-[[data-slot=input-group-control]:disabled]:cursor-not-allowed',
        // A textarea makes the group taller than one line, so addons align to the top instead.
        'has-[>textarea]:items-start',
        className,
      )}
      onMouseDown={(event) => {
        onMouseDown?.(event);
        if (event.defaultPrevented || event.target !== event.currentTarget) return;
        // Clicking the group's own padding should focus the field, the way a bare input's padding
        // does. Guarded to the group itself so clicks on addons and buttons behave normally.
        event.preventDefault();
        event.currentTarget
          .querySelector<HTMLElement>('[data-slot="input-group-control"]')
          ?.focus();
      }}
      {...props}
    />
  ),
);
InputGroup.displayName = 'InputGroup';

const inputGroupAddonVariants = cva(
  [
    'text-fg3 flex shrink-0 items-center gap-1.5 text-xs select-none',
    '[&_svg]:pointer-events-none [&_svg]:size-4',
  ],
  {
    variants: {
      align: {
        start: 'pl-3',
        end: 'pr-3',
      },
    },
    defaultVariants: {
      align: 'start',
    },
  },
);

export interface InputGroupAddonProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof inputGroupAddonVariants> {}

/**
 * Content beside the field. `align="start"` leads, `align="end"` trails.
 *
 * Purely decorative content — an icon or a unit — should carry `aria-hidden`, since the field's own
 * label is what names the control.
 */
const InputGroupAddon = React.forwardRef<HTMLDivElement, InputGroupAddonProps>(
  ({ className, align, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="input-group-addon"
      data-align={align ?? 'start'}
      className={cn(inputGroupAddonVariants({ align }), className)}
      {...props}
    />
  ),
);
InputGroupAddon.displayName = 'InputGroupAddon';

export type InputGroupTextProps = React.HTMLAttributes<HTMLSpanElement>;

/** Static text inside an addon, such as a unit or a prefix. */
const InputGroupText = React.forwardRef<HTMLSpanElement, InputGroupTextProps>(
  ({ className, ...props }, ref) => (
    <span
      ref={ref}
      data-slot="input-group-text"
      className={cn('whitespace-nowrap', className)}
      {...props}
    />
  ),
);
InputGroupText.displayName = 'InputGroupText';

export type InputGroupButtonProps = ButtonProps;

/** A Button sized to sit inside the group without pushing its height out. */
const InputGroupButton = React.forwardRef<HTMLButtonElement, InputGroupButtonProps>(
  ({ className, variant = 'ghost', size = 'sm', type = 'button', ...props }, ref) => (
    <Button
      ref={ref}
      data-slot="input-group-button"
      variant={variant}
      size={size}
      type={type}
      className={cn('h-6 px-2 text-xs', className)}
      {...props}
    />
  ),
);
InputGroupButton.displayName = 'InputGroupButton';

/**
 * The field. Same control as `Input` with its border, fill, and focus ring removed, because the
 * group draws them instead.
 */
const InputGroupInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    data-slot="input-group-control"
    className={cn(
      'text-fg2 placeholder:text-fg4 h-8 w-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-hidden',
      'disabled:text-fg4 disabled:cursor-not-allowed',
      className,
    )}
    {...props}
  />
));
InputGroupInput.displayName = 'InputGroupInput';

/** The multi-line field. Same relationship to `Textarea` as `InputGroupInput` has to `Input`. */
const InputGroupTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, rows, ...props }, ref) => (
  <textarea
    ref={ref}
    data-slot="input-group-control"
    rows={rows ?? 3}
    className={cn(
      'text-fg2 placeholder:text-fg4 w-full min-w-0 flex-1 resize-none bg-transparent px-3 py-2 text-sm outline-hidden',
      'disabled:text-fg4 disabled:cursor-not-allowed',
      className,
    )}
    {...props}
  />
));
InputGroupTextarea.displayName = 'InputGroupTextarea';

export {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
};
