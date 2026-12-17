import * as React from 'react';
import { type VariantProps } from 'class-variance-authority';

import { ArrowUpRightIcon } from '../icons/central-line';
import { isExternalLink as detectExternalLink } from '../lib/is-external-link';
import { Button, buttonVariants, type ButtonProps } from './Button';
import { useLinkComponent } from './LinkComponentContext';

export interface LinkButtonProps
  extends React.AnchorHTMLAttributes<HTMLAnchorElement>, VariantProps<typeof buttonVariants> {
  leftIcon?: React.ReactElement;
  rightIcon?: React.ReactElement;
  isExternal?: boolean;
  /**
   * `size="icon"` is deprecated — use `<LinkIconButton>` instead, which provides a required
   * `label` for accessibility and consistent icon sizing across all button heights.
   * Other size values are not deprecated.
   */
  size?: VariantProps<typeof buttonVariants>['size'];
  tooltip?: ButtonProps['tooltip'];
  tooltipSide?: ButtonProps['tooltipSide'];
  tooltipAlign?: ButtonProps['tooltipAlign'];
  tooltipOpenDelay?: ButtonProps['tooltipOpenDelay'];
  tooltipClassName?: ButtonProps['tooltipClassName'];
  tooltipShouldRenderInline?: ButtonProps['tooltipShouldRenderInline'];
}

export function LinkButton({
  className,
  variant,
  size,
  leftIcon,
  rightIcon,
  isExternal,
  href,
  children,
  tooltip,
  tooltipSide,
  tooltipAlign,
  tooltipOpenDelay,
  tooltipClassName,
  tooltipShouldRenderInline,
  ...props
}: LinkButtonProps) {
  if (size === 'icon' && process.env.NODE_ENV === 'development') {
    console.warn('LinkButton size "icon" is deprecated — use <LinkIconButton> instead.');
  }

  const Link = useLinkComponent();
  const isIconSize = size === 'icon';
  const _isExternal = isExternal ?? detectExternalLink(href);
  const _rightIcon = !isIconSize
    ? (rightIcon ?? (_isExternal ? <ArrowUpRightIcon /> : undefined))
    : undefined;

  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      leftIcon={!isIconSize ? leftIcon : undefined}
      rightIcon={_rightIcon}
      tooltip={tooltip}
      tooltipSide={tooltipSide}
      tooltipAlign={tooltipAlign}
      tooltipOpenDelay={tooltipOpenDelay}
      tooltipClassName={tooltipClassName}
      tooltipShouldRenderInline={tooltipShouldRenderInline}
      asChild
    >
      {/* oxlint-disable-next-line react-compiler/static-components */}
      <Link
        href={href}
        {...(_isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        {...props}
      >
        {children}
      </Link>
    </Button>
  );
}
