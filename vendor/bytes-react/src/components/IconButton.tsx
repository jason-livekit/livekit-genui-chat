import * as React from 'react';
import { type VariantProps } from 'class-variance-authority';

import { cn } from '../lib/utils';
import { Button, buttonVariants } from './Button';
import { ToggleTip, ToggleTipContent, ToggleTipTrigger, type ToggleTipDelay } from './ToggleTip';

export type IconButtonSize = 'sm' | 'md' | 'lg';

export const ICON_BUTTON_SIZE_MAP: Record<
  IconButtonSize,
  {
    buttonSize: Exclude<VariantProps<typeof buttonVariants>['size'], null | undefined>;
    iconClass: string;
  }
> = {
  sm: { buttonSize: 'icon-sm', iconClass: 'size-4' },
  md: { buttonSize: 'icon-md', iconClass: 'size-4' },
  lg: { buttonSize: 'icon-lg', iconClass: 'size-5' },
};

export interface IconButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
> {
  children: React.ReactElement<{ className?: string }>;
  label: string;
  variant?: VariantProps<typeof buttonVariants>['variant'];
  size?: IconButtonSize;
  /** A semi-private (non-publicized) prop indicating whether to render as a child element (e.g. a Link).
   * When true, the caller must also prepare the icon, as is the case with `LinkIconButton`. */
  asChild?: boolean;
  /**
   * Tooltip shown on hover/focus. Defaults to the `label` text (`aria-hidden`, since the button
   * already announces it via `aria-label`). Pass `false` to suppress the tooltip entirely, or any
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
}

const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      children,
      label,
      variant,
      size = 'sm',
      className,
      asChild,
      tooltip,
      tooltipSide,
      tooltipAlign,
      tooltipOpenDelay,
      tooltipClassName,
      tooltipShouldRenderInline,
      ...props
    },
    ref,
  ) => {
    const { buttonSize, iconClass } = ICON_BUTTON_SIZE_MAP[size];
    const content = asChild
      ? children
      : React.cloneElement(children, {
          ...children.props,
          className: cn(iconClass, children.props.className),
        });

    const button = (
      <Button
        ref={ref}
        variant={variant}
        size={buttonSize}
        aria-label={label}
        className={className}
        asChild={asChild}
        {...props}
      >
        {content}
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
  },
);
IconButton.displayName = 'IconButton';

export { IconButton };
