import {
  CircleInfoIcon,
  CloseIcon,
  LightBulbIcon,
  LockSolidIcon,
  MegaphoneIcon,
  TriangleExclamationSolidIcon,
} from '@repo/bytes-react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '../lib/utils';
import { IconButton } from './IconButton';

const alertVariants = cva(['group rounded-md'], {
  variants: {
    variant: {
      tip: 'bg-bg2 text-fg1 border-separator1',
      note: 'bg-bgAccentPrimary1 text-fgAccentPrimary1 border-separatorAccentPrimary',
      important: 'bg-bgAccentSecondary1 text-fgAccentSecondary1 border-separatorAccentSecondary1',
      caution: 'bg-bgModerate1 text-fgModerate border-separatorModerate',
      warning: 'bg-bgSerious1 text-fgSerious1 border-separatorSerious1',
      security: 'bg-bgAccentPrimary1 text-fgAccentPrimary1 border-separatorAccentPrimary',
      promotion: 'bg-bgAccentPrimary1 text-fgAccentPrimary1 border-separatorAccentPrimary',
    },
    size: {
      md: 'px-4 py-3 text-sm',
      sm: 'px-3 py-1 text-xs',
    },
  },
  defaultVariants: {
    variant: 'tip',
    size: 'md',
  },
});

const ICONS = {
  tip: LightBulbIcon,
  note: CircleInfoIcon,
  important: CircleInfoIcon,
  caution: TriangleExclamationSolidIcon,
  warning: TriangleExclamationSolidIcon,
  security: LockSolidIcon,
  promotion: MegaphoneIcon,
};

export type AlertVariant = NonNullable<VariantProps<typeof alertVariants>['variant']>;
export type AlertSize = NonNullable<VariantProps<typeof alertVariants>['size']>;

interface AlertProps<T extends React.ElementType = 'div'> extends VariantProps<
  typeof alertVariants
> {
  title?: string;
  variant: AlertVariant;
  /** Controls padding and font size. */
  size?: AlertSize;
  /** Drops margins and rounded corners so the alert can sit edge-to-edge. */
  isFullBleed?: boolean;
  /** Hides the leading variant icon. Shown by default. */
  hideIcon?: boolean;
  /** Shows a dismiss button. Always pair with an `onDismiss` handler. */
  isDismissible?: boolean;
  /** Called when the dismiss button is clicked. */
  onDismiss?: () => void;
  /** Trailing action(s) shown beside the content, pinned to the end, or below in small containers. */
  actions?: React.ReactNode;
  /** The element or component to render as. Defaults to `div`. */
  as?: T;
}

type AlertPropsWithAs<T extends React.ElementType> = AlertProps<T> &
  Omit<React.ComponentPropsWithoutRef<T>, keyof AlertProps<T>>;

/**
 * Represents the variant of alert, inspired by Microsoft's Markdown reference.
 *
 * - `tip`: Optional information to help a user be more successful.
 * - `note`: Information the user should notice even if skimming.
 * - `important`: Essential information required for user success.
 * - `caution`: Negative potential consequences of an action.
 * - `Moderate`: Dangerous certain consequences of an action.
 *
 * @see [Microsoft Markdown Reference](https://learn.microsoft.com/en-us/contribute/markdown-reference#alerts-note-tip-important-caution-Moderate)
 */
export function Alert<T extends React.ElementType = 'div'>({
  variant = 'note',
  size = 'md',
  title,
  children,
  isFullBleed,
  hideIcon,
  isDismissible,
  onDismiss,
  actions,
  className,
  as,
  ...props
}: AlertPropsWithAs<T>) {
  const Component = as || 'div';
  const Icon = ICONS[variant];

  // The dismiss button's inset, and the end-padding reserved so content/actions never overlap it.
  const DISMISS_LAYOUTS = {
    md: { offset: 'inset-e-3.5 top-3', gutter: 'pe-13' },
    sm: { offset: 'inset-e-1 top-1', gutter: 'pe-9' },
  } as const;

  const dismissLayout = DISMISS_LAYOUTS[size];

  const isSmall = size === 'sm';
  const contentPadding = isSmall ? 'py-1.5' : 'py-1';

  const titleElement = title && <strong className="block font-bold">{title}</strong>;

  const content = (
    <div className="space-y-2">
      {!hideIcon ? (
        <div className={cn('grid grid-cols-[auto_1fr]', isSmall ? 'gap-1' : 'gap-2')}>
          <Icon className={isSmall ? 'size-4' : 'size-5'} />
          <div className={cn(isSmall ? 'space-y-1' : 'space-y-2')}>
            {titleElement}
            {children}
          </div>
        </div>
      ) : (
        <>
          {titleElement}
          {children}
        </>
      )}
    </div>
  );

  const dismissButton = isDismissible && (
    <IconButton
      label="Dismiss"
      variant="ghost"
      size="sm"
      className={cn(
        'text-inherit absolute [&:not([aria-disabled="true"])]:hover:bg-current/15',
        dismissLayout.offset,
      )}
      onClick={onDismiss}
    >
      <CloseIcon />
    </IconButton>
  );

  return (
    <Component
      data-component="alert"
      data-alert={variant}
      className={cn(
        alertVariants({ variant, size }),
        '@container border relative',
        isFullBleed ? 'rounded-none' : 'my-8',
        isDismissible && dismissLayout.gutter,
        className,
      )}
      {...props}
    >
      {actions ? (
        <div className="flex flex-col items-stretch gap-3 @md:flex-row @md:items-start @md:justify-between">
          <div className={cn('min-w-0 @sm:flex-1', contentPadding)}>{content}</div>
          <div className={cn('flex shrink-0 items-center', isSmall ? 'gap-1' : 'gap-3')}>
            {actions}
          </div>
        </div>
      ) : (
        <div className={contentPadding}>{content}</div>
      )}
      {dismissButton}
    </Component>
  );
}
