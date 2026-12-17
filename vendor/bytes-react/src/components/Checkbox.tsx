'use client';

import * as React from 'react';
import { Checkbox as CheckboxPrimitive } from 'radix-ui';

import { CheckIcon, MinusSmallIcon } from '../../gen/icons';
import { cn } from '../lib/utils';

const Checkbox = React.forwardRef<
  React.ComponentRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 focus-visible:ring-1 focus-visible:ring-offset-2 focus-visible:outline-hidden',
      'border-separator2 peer h-4 w-4 shrink-0 rounded border disabled:cursor-not-allowed disabled:opacity-50',
      'data-[state=checked]:bg-fgAccentPrimary1 data-[state=checked]:border-fgAccentPrimary1',
      'data-[state=indeterminate]:bg-fgAccentPrimary1 data-[state=indeterminate]:border-fgAccentPrimary1',
      className,
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator
      className={cn('flex items-center justify-center', 'text-bg0', 'h-full w-full')}
    >
      {props.checked === 'indeterminate' ? (
        <MinusSmallIcon className="h-[14px] w-[14px] [&_path]:[stroke-width:2]" />
      ) : (
        <CheckIcon className="h-[14px] w-[14px] [&_path]:[stroke-width:2]" />
      )}
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

type CheckboxIndicatorProps = {
  checked: boolean;
  disabled?: boolean;
  className?: string;
};

function CheckboxIndicator({ checked, disabled, className }: CheckboxIndicatorProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-4 shrink-0 items-center justify-center rounded border border-separator2',
        checked && 'bg-fgAccentPrimary1 border-fgAccentPrimary1',
        disabled && 'opacity-50',
        className,
      )}
    >
      {checked && <CheckIcon className="text-bg0 h-[14px] w-[14px] [&_path]:[stroke-width:2]" />}
    </span>
  );
}

export { Checkbox, CheckboxIndicator };
