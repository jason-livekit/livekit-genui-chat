'use client';

import { useState } from 'react';

import { TrashCanIcon } from '../../gen/icons';
import { IconButton, type IconButtonProps } from './IconButton';
import { Popover, PopoverContent, PopoverTrigger } from './Popover';

export interface ConfirmDeleteIconButtonProps extends Omit<
  IconButtonProps,
  | 'variant'
  | 'children'
  | 'asChild'
  | 'tooltipSide'
  | 'tooltipAlign'
  | 'tooltipOpenDelay'
  | 'tooltipClassName'
  | 'tooltipShouldRenderInline'
> {
  onDelete: () => void;
}

export function ConfirmDeleteIconButton({
  onDelete,
  onClick,
  tooltip,
  ...rest
}: ConfirmDeleteIconButtonProps) {
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <Popover
      onOpenChange={(open) => {
        if (!open) setIsConfirming(false);
      }}
    >
      <PopoverTrigger asChild>
        <IconButton
          type="button"
          {...rest}
          variant={isConfirming ? 'destructive' : 'ghost'}
          tooltip={isConfirming ? false : tooltip}
          onClick={(e) => {
            onClick?.(e);
            if (!isConfirming) {
              setIsConfirming(true);
              return;
            }
            setIsConfirming(false);
            onDelete();
          }}
        >
          <TrashCanIcon />
        </IconButton>
      </PopoverTrigger>
      <PopoverContent side="top" className="bg-bg3 px-3 py-1.5 text-xs">
        Click again to confirm delete
      </PopoverContent>
    </Popover>
  );
}
