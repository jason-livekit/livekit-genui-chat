import React from 'react';
import { type VariantProps } from 'class-variance-authority';

import { useTaskButton } from '../hooks/useTaskButton';
import { cn } from '../lib/utils';
import { Button, buttonVariants } from './Button';
import { ICON_BUTTON_SIZE_MAP, type IconButtonSize } from './IconButton';
import { Spinner } from './Spinner';
import { ToggleTip, ToggleTipContent, ToggleTipTrigger, type ToggleTipDelay } from './ToggleTip';

const SPINNER_DIAMETER: Record<IconButtonSize, number> = {
  sm: 14,
  md: 14,
  lg: 16,
};

export interface TaskIconButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
> {
  ref?: React.Ref<HTMLButtonElement>;
  children: React.ReactElement<{ className?: string }>;
  label: string;
  variant?: VariantProps<typeof buttonVariants>['variant'];
  size?: IconButtonSize;
  /**
   * Tooltip shown on hover. Defaults to the `label` text (`aria-hidden`, since the button already
   * announces it via `aria-label`). Pass `false` to suppress the tooltip entirely, or any
   * `ReactNode` for custom content (announced normally by screen readers).
   */
  tooltip?: false | React.ReactNode;
  tooltipSide?: React.ComponentProps<typeof ToggleTipContent>['side'];
  tooltipAlign?: React.ComponentProps<typeof ToggleTipContent>['align'];
  /** See {@link ToggleTip}'s `openDelay`. Omit to inherit the nearest `ToggleTipProvider`. */
  tooltipOpenDelay?: ToggleTipDelay;
  tooltipClassName?: string;
  /** See {@link ToggleTipContent}'s `shouldRenderInline`. */
  tooltipShouldRenderInline?: React.ComponentProps<typeof ToggleTipContent>['shouldRenderInline'];

  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => Promise<unknown>;
  isPending?: boolean;
}

export function TaskIconButton({
  ref,
  children,
  label,
  variant,
  size = 'sm',
  className,
  tooltip,
  tooltipSide,
  tooltipAlign,
  tooltipOpenDelay,
  tooltipClassName,
  tooltipShouldRenderInline,
  onClick,
  isPending,
  disabled,
  ...props
}: TaskIconButtonProps) {
  const { handleClick, isPendingState } = useTaskButton({ onClick, isPending });
  const { buttonSize, iconClass } = ICON_BUTTON_SIZE_MAP[size];

  const preparedIcon = React.cloneElement(children, {
    ...children.props,
    className: cn(iconClass, children.props.className, 'group-data-[pending=true]:opacity-0'),
  });

  const button = (
    <Button
      ref={ref}
      onClick={handleClick}
      disabled={isPendingState || disabled}
      data-pending={isPendingState}
      variant={variant}
      size={buttonSize}
      aria-label={label}
      className={className}
      {...props}
    >
      {preparedIcon}
      <div
        aria-hidden
        className="absolute top-0 left-0 flex h-full w-full items-center justify-center group-data-[pending=false]:opacity-0 group-data-[pending=true]:opacity-100"
      >
        <Spinner diameter={SPINNER_DIAMETER[size]} />
      </div>
    </Button>
  );

  if (tooltip === false) return button;

  const isDefaultLabel = tooltip === undefined || tooltip === true;

  return (
    <ToggleTip openDelay={tooltipOpenDelay} shouldOpenOnFocus shouldIgnoreTouchOpen>
      <ToggleTipTrigger asChild>{button}</ToggleTipTrigger>
      <ToggleTipContent
        side={tooltipSide ?? 'top'}
        align={tooltipAlign}
        aria-hidden={isDefaultLabel ? true : undefined}
        className={tooltipClassName}
        shouldRenderInline={tooltipShouldRenderInline}
      >
        {isDefaultLabel ? label : tooltip}
      </ToggleTipContent>
    </ToggleTip>
  );
}
