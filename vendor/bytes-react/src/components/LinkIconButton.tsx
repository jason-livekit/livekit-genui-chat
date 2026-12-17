import * as React from 'react';

import { cn } from '../lib/utils';
import {
  IconButton,
  ICON_BUTTON_SIZE_MAP,
  type IconButtonProps,
  type IconButtonSize,
} from './IconButton';
import { useLinkComponent } from './LinkComponentContext';

export interface LinkIconButtonProps extends Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  'children'
> {
  children: React.ReactElement<{ className?: string }>;
  label: string;
  variant?: IconButtonProps['variant'];
  size?: IconButtonSize;
  tooltip?: IconButtonProps['tooltip'];
  tooltipSide?: IconButtonProps['tooltipSide'];
  tooltipAlign?: IconButtonProps['tooltipAlign'];
  tooltipOpenDelay?: IconButtonProps['tooltipOpenDelay'];
  tooltipClassName?: IconButtonProps['tooltipClassName'];
  tooltipShouldRenderInline?: IconButtonProps['tooltipShouldRenderInline'];
}

export function LinkIconButton({
  children,
  label,
  variant,
  size = 'sm',
  href,
  className,
  tooltip,
  tooltipSide,
  tooltipAlign,
  tooltipOpenDelay,
  tooltipClassName,
  tooltipShouldRenderInline,
  ...props
}: LinkIconButtonProps) {
  const Link = useLinkComponent();
  const { iconClass } = ICON_BUTTON_SIZE_MAP[size];
  const preparedIcon = React.cloneElement(children, {
    ...children.props,
    className: cn(iconClass, children.props.className),
  });

  return (
    <IconButton
      asChild
      label={label}
      variant={variant}
      size={size}
      className={className}
      tooltip={tooltip}
      tooltipSide={tooltipSide}
      tooltipAlign={tooltipAlign}
      tooltipOpenDelay={tooltipOpenDelay}
      tooltipClassName={tooltipClassName}
      tooltipShouldRenderInline={tooltipShouldRenderInline}
    >
      {/* oxlint-disable-next-line react-compiler/static-components */}
      <Link href={href} {...props}>
        {preparedIcon}
      </Link>
    </IconButton>
  );
}
