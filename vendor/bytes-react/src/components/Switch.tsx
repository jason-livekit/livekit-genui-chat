'use client';

import * as React from 'react';
import { Switch as SwitchPrimitives } from 'radix-ui';

import { CheckIcon } from '../../gen/icons';
import { cn } from '../lib/utils';

export type SwitchProps = React.ComponentProps<typeof SwitchPrimitives.Root> & {
  className?: string;
  stateLabels?: {
    on: string;
    off: string;
  };
};

const Switch = React.forwardRef<React.ComponentRef<typeof SwitchPrimitives.Root>, SwitchProps>(
  ({ className, stateLabels, ...props }, ref) => {
    return (
      <div className="inline-flex w-[60px] items-center">
        <SwitchPrimitives.Root
          onCheckedChange={(checked) => {
            props.onCheckedChange?.(checked);
          }}
          className={cn(
            'focus-visible:ring-ring group peer relative inline-flex shrink-0 cursor-pointer items-center rounded transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50',
            'focus-visible:ring-offset-bg1 data-[state=checked]:border-fgAccentPrimary2 data-[state=checked]:bg-bgAccentPrimary2 data-[state=unchecked]:bg-bg3 border border-separator2 data-[state=checked]:w-7',
            'h-4 w-8',
            className,
          )}
          {...props}
          ref={ref}
        >
          <SwitchPrimitives.Thumb
            className={cn(
              'border-fg4 bg-bg1 pointer-events-none flex h-4 w-4 items-center justify-center rounded-[3px] border ring-0 transition-transform data-[state=checked]:border-fgAccentPrimary1',
              'data-[state=unchecked]:-translate-x-px data-[state=unchecked]:bg-bg0',
              'data-[state=checked]:bg-fgAccentPrimary1 data-[state=checked]:translate-x-4',
            )}
          >
            <CheckIcon className="text-bg0 hidden size-4 group-data-[state=checked]:block [&_path]:[stroke-width:2]" />
          </SwitchPrimitives.Thumb>
          <div className="text-xxs text-mono-caps absolute left-10 font-bold">
            <span className="text-fg1 hidden leading-none group-data-[state=checked]:block">
              {stateLabels?.on ?? 'On'}
            </span>
            <span className="text-fg3 hidden leading-none group-data-[state=unchecked]:block">
              {stateLabels?.off ?? 'Off'}
            </span>
          </div>
        </SwitchPrimitives.Root>
      </div>
    );
  },
);
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
