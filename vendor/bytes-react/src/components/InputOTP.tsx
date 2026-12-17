'use client';

import * as React from 'react';
// Radix ships this primitive behind an `unstable_` prefix, meaning its API carries no semver
// guarantee. It is imported in exactly one place on purpose: this wrapper is the abstraction
// boundary, so if the upstream API shifts, only this file changes rather than every call site. The
// alternative is shadcn's route of adding the `input-otp` package as a dependency.
import { unstable_OneTimePasswordField as OneTimePasswordFieldPrimitive } from 'radix-ui';

import { cn } from '../lib/utils';

/**
 * A one-time passcode field: a row of single-character boxes that behave as one input.
 *
 * Each box is a real `input`, and Radix wires up the behaviour people expect from an OTP field —
 * pasting the whole code fills every box, typing advances, Backspace steps back, and arrow keys move
 * between boxes without leaving the field's single tab stop.
 *
 * Render one `InputOTPSlot` per character. Radix reads their order from the DOM, so grouping them
 * inside `InputOTPGroup` with an `InputOTPSeparator` between groups is purely visual.
 *
 * Inside a form, add an `InputOTPHiddenInput` so the assembled value submits under one `name`.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/one-time-password-field}
 */
const InputOTP = React.forwardRef<
  React.ComponentRef<typeof OneTimePasswordFieldPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof OneTimePasswordFieldPrimitive.Root>
>(({ className, ...props }, ref) => (
  <OneTimePasswordFieldPrimitive.Root
    ref={ref}
    data-slot="input-otp"
    className={cn('flex items-center gap-2 data-disabled:opacity-50', className)}
    {...props}
  />
));
InputOTP.displayName = 'InputOTP';

export type InputOTPGroupProps = React.HTMLAttributes<HTMLDivElement>;

/** Visual grouping only — it has no effect on ordering or keyboard behaviour. */
const InputOTPGroup = React.forwardRef<HTMLDivElement, InputOTPGroupProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="input-otp-group"
      className={cn('flex items-center gap-2', className)}
      {...props}
    />
  ),
);
InputOTPGroup.displayName = 'InputOTPGroup';

/**
 * One character box. Styling matches `Input` — `separator2` border on `bg1`, accent focus ring —
 * sized square and centred, with monospace digits so the code doesn't shift width as it's typed.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/one-time-password-field#input}
 */
const InputOTPSlot = React.forwardRef<
  React.ComponentRef<typeof OneTimePasswordFieldPrimitive.Input>,
  React.ComponentPropsWithoutRef<typeof OneTimePasswordFieldPrimitive.Input>
>(({ className, ...props }, ref) => (
  <OneTimePasswordFieldPrimitive.Input
    ref={ref}
    data-slot="input-otp-slot"
    className={cn(
      'border-separator2 bg-bg1 text-fg1 size-9 rounded border text-center font-mono text-sm transition-colors',
      'placeholder:text-fg4',
      'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 focus-visible:border-fgAccentPrimary1 focus-visible:ring-1 focus-visible:ring-offset-2 focus-visible:outline-hidden',
      'read-only:bg-bg2',
      'disabled:border-separator1 disabled:text-fg4 disabled:cursor-not-allowed',
      className,
    )}
    {...props}
  />
));
InputOTPSlot.displayName = 'InputOTPSlot';

export type InputOTPSeparatorProps = React.HTMLAttributes<HTMLDivElement>;

/** A dash between groups. Decorative, so it is hidden from assistive technology. */
const InputOTPSeparator = React.forwardRef<HTMLDivElement, InputOTPSeparatorProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      role="presentation"
      aria-hidden
      data-slot="input-otp-separator"
      className={cn('bg-separator2 h-px w-2 shrink-0', className)}
      {...props}
    />
  ),
);
InputOTPSeparator.displayName = 'InputOTPSeparator';

/**
 * A hidden input carrying the full assembled code, so a form submits one value under the root's
 * `name` rather than one value per box.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/one-time-password-field#hiddeninput}
 */
const InputOTPHiddenInput = OneTimePasswordFieldPrimitive.HiddenInput;

export { InputOTP, InputOTPGroup, InputOTPHiddenInput, InputOTPSeparator, InputOTPSlot };
