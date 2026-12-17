import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { PASSWORD_MANAGER_IGNORE_ATTRS } from '../lib';
import { cn } from '../lib/utils';

const inputVariants = cva(
  [
    'text-fg2 text-sm file:font-medium',
    'border-separator2 bg-bg1 placeholder:text-fg4 flex w-full rounded border px-3 py-1 transition-colors file:border-0 file:bg-transparent file:text-sm',
    'accent-fgAccentPrimary1 focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 focus-visible:ring-1 focus-visible:ring-offset-2 focus-visible:outline-hidden focus-visible:invalid:ring-red-300',
    'read-only:bg-bg2 read-only:accent-separator1',
    'disabled:border-separator1 disabled:text-fg4 disabled:cursor-not-allowed',
  ],
  {
    variants: {
      size: {
        sm: 'h-7',
        md: 'h-9',
        lg: 'h-11',
      },
    },
    defaultVariants: {
      size: 'sm',
    },
  },
);

export interface InputProps
  extends
    Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'>,
    VariantProps<typeof inputVariants> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, size, ...props }, ref) => {
    return (
      <input
        {...PASSWORD_MANAGER_IGNORE_ATTRS}
        type={type}
        className={cn(inputVariants({ size }), className)}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = 'Input';

type RadioIndicatorProps = {
  checked: boolean;
  disabled?: boolean;
  className?: string;
};

function RadioIndicator({ checked, disabled, className }: RadioIndicatorProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-4 shrink-0 items-center justify-center rounded-full border border-separator2',
        checked && 'border-fgAccentPrimary1',
        disabled && 'opacity-50',
        className,
      )}
    >
      {checked && <span className="bg-fgAccentPrimary1 size-2 rounded-full" />}
    </span>
  );
}

export { Input, RadioIndicator };
