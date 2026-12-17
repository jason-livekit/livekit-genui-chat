import * as React from 'react';
import { Slot as SlotPrimitive } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';

import { CircleQuestionmarkIcon } from '../../gen/icons';
import { cn } from '../lib/utils';
import { ToggleTip } from './ToggleTip';

export const sizes = {
  large: 'px-1.5 py-0.5 text-xs ',
  medium: 'px-1 py-0.25 text-xxs',
} as const;

export const variants = {
  muted: 'bg-bg3 text-fg3',
  accent: 'bg-bgAccentPrimary2 text-fgAccentPrimary1',
  accent2: 'bg-bgAccentSecondary2 text-fgAccentSecondary1',
  success: 'bg-bgSuccess2 text-fgSuccess',
  warning: 'bg-bgModerate2 text-fgModerate',
  error: 'bg-bgSerious2 text-fgSerious1',
  fatal: 'bg-fgSerious1 text-bgSerious2',
} as const;

const badgeVariants = cva(
  'text-mono-caps pointer-events-none inline-flex h-min w-fit items-center justify-center gap-1 rounded font-semibold whitespace-nowrap select-none',
  {
    variants: {
      size: sizes,
      variant: variants,
    },
    defaultVariants: {
      size: 'medium',
      variant: 'muted',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {
  leftIcon?: React.ReactElement<{ className?: string }>;
  rightIcon?: React.ReactElement<{ className?: string }>;
  /** Render as the child element (e.g. a `<button>`) instead of a `<div>`, merging Badge's classes onto it. */
  asChild?: boolean;
  /** Wraps the badge in a `ToggleTip`, revealing this content on hover/click. */
  tooltip?: React.ReactNode;
}

function sizeIcon(variant: VariantProps<typeof badgeVariants>['size']) {
  return ((size) => {
    switch (size) {
      case 'medium':
        return 'w-2.5 h-2.5';
      case undefined:
      case null:
      case 'large':
        return 'w-3 h-3';
    }
  })(variant);
}

const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  (
    { className, variant, size, leftIcon, rightIcon, asChild = false, tooltip, children, ...props },
    ref,
  ) => {
    if (tooltip) {
      return (
        <ToggleTip
          trigger={
            <Badge
              ref={ref}
              variant={variant}
              size={size}
              leftIcon={leftIcon}
              rightIcon={rightIcon ?? <CircleQuestionmarkIcon />}
              // Badge's base class carries `pointer-events-none`; a tooltip trigger needs to
              // receive hover/click events, so restore pointer events here.
              className={cn('pointer-events-auto cursor-help', className)}
              asChild
              {...props}
            >
              <button type="button">{children}</button>
            </Badge>
          }
        >
          {tooltip}
        </ToggleTip>
      );
    }

    const iconSize = sizeIcon(size);
    const leftIconPrepared =
      leftIcon &&
      React.cloneElement(leftIcon, {
        className: cn(iconSize, leftIcon.props?.className),
      });
    const rightIconPrepared =
      rightIcon &&
      React.cloneElement(rightIcon, {
        className: cn(iconSize, rightIcon.props?.className),
      });

    if (asChild && React.isValidElement(children)) {
      type ChildProps = { children?: React.ReactNode; className?: string };
      const child = React.Children.only(children) as React.ReactElement<ChildProps>;
      const childWithContent = React.cloneElement(child, {
        children: (
          <>
            {leftIconPrepared}
            {child.props.children}
            {rightIconPrepared}
          </>
        ),
      });
      return (
        <SlotPrimitive.Slot
          ref={ref}
          className={cn(badgeVariants({ variant, size, className }), child.props.className)}
          {...props}
        >
          {childWithContent}
        </SlotPrimitive.Slot>
      );
    }

    return (
      <div className={cn(badgeVariants({ variant, size, className }))} ref={ref} {...props}>
        {leftIconPrepared}
        {children}
        {rightIconPrepared}
      </div>
    );
  },
);
Badge.displayName = 'Badge';

export { Badge };
