import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';

import { cn } from '../lib/utils';
import { Button } from './Button';

export type AttachmentState = 'idle' | 'uploading' | 'processing' | 'error' | 'done';

const attachmentVariants = cva(
  [
    'group/attachment relative flex w-fit max-w-full min-w-0 shrink-0 flex-wrap rounded-lg border',
    'border-separator1 bg-bg1 text-fg1 transition-colors',
    'focus-within:ring-fgAccentPrimary1 focus-within:ring-offset-bg1 focus-within:ring-1 focus-within:ring-offset-2',
    'has-[>a,>button]:hover:bg-bg2',
    'data-[state=error]:border-separatorSerious1 data-[state=error]:bg-bgSerious1',
    'data-[state=idle]:border-dashed',
  ],
  {
    variants: {
      size: {
        default: 'gap-2 p-2 text-sm',
        sm: 'gap-2 p-1.5 text-xs',
        xs: 'gap-1.5 p-1 text-xs',
      },
      orientation: {
        horizontal: 'min-w-40 items-center',
        vertical: 'w-32 flex-col items-stretch',
      },
    },
    defaultVariants: {
      size: 'default',
      orientation: 'horizontal',
    },
  },
);

export interface AttachmentProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof attachmentVariants> {
  /** The upload lifecycle state used to style the attachment. */
  state?: AttachmentState;
}

const Attachment = React.forwardRef<HTMLDivElement, AttachmentProps>(
  ({ className, state = 'done', size = 'default', orientation = 'horizontal', ...props }, ref) => (
    <div
      ref={ref}
      data-slot="attachment"
      data-state={state}
      data-size={size}
      data-orientation={orientation}
      className={cn(attachmentVariants({ size, orientation }), className)}
      {...props}
    />
  ),
);
Attachment.displayName = 'Attachment';

const attachmentMediaVariants = cva(
  [
    'bg-bg3 text-fg2 relative flex aspect-square w-10 shrink-0 items-center justify-center overflow-hidden rounded-md',
    'group-data-[orientation=vertical]/attachment:w-full',
    'group-data-[size=sm]/attachment:w-8 group-data-[size=xs]/attachment:w-7',
    'group-data-[orientation=vertical]/attachment:group-data-[size=sm]/attachment:w-full group-data-[orientation=vertical]/attachment:group-data-[size=xs]/attachment:w-full',
    'group-data-[state=error]/attachment:bg-bgSerious2 group-data-[state=error]/attachment:text-fgSerious1',
    '[&_svg]:pointer-events-none [&_svg]:size-4',
    'group-data-[orientation=vertical]/attachment:[&_svg]:size-6 group-data-[size=xs]/attachment:[&_svg]:size-3',
  ],
  {
    variants: {
      variant: {
        icon: '',
        image:
          'opacity-60 group-data-[state=done]/attachment:opacity-100 group-data-[state=idle]/attachment:opacity-100 [&_img]:size-full [&_img]:object-cover',
      },
    },
    defaultVariants: {
      variant: 'icon',
    },
  },
);

export interface AttachmentMediaProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof attachmentMediaVariants> {}

const AttachmentMedia = React.forwardRef<HTMLDivElement, AttachmentMediaProps>(
  ({ className, variant = 'icon', ...props }, ref) => (
    <div
      ref={ref}
      data-slot="attachment-media"
      data-variant={variant}
      className={cn(attachmentMediaVariants({ variant }), className)}
      {...props}
    />
  ),
);
AttachmentMedia.displayName = 'AttachmentMedia';

export type AttachmentContentProps = React.HTMLAttributes<HTMLDivElement>;

const AttachmentContent = React.forwardRef<HTMLDivElement, AttachmentContentProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="attachment-content"
      className={cn(
        'max-w-full min-w-0 flex-1 leading-tight group-data-[orientation=vertical]/attachment:w-full group-data-[orientation=vertical]/attachment:px-1',
        className,
      )}
      {...props}
    />
  ),
);
AttachmentContent.displayName = 'AttachmentContent';

export type AttachmentTitleProps = React.HTMLAttributes<HTMLSpanElement>;

const AttachmentTitle = React.forwardRef<HTMLSpanElement, AttachmentTitleProps>(
  ({ className, ...props }, ref) => (
    <span
      ref={ref}
      data-slot="attachment-title"
      className={cn(
        'block max-w-full min-w-0 truncate font-medium',
        'group-data-[state=processing]/attachment:text-fg3 group-data-[state=processing]/attachment:animate-pulse',
        'group-data-[state=uploading]/attachment:text-fg3 group-data-[state=uploading]/attachment:animate-pulse',
        'motion-reduce:animate-none',
        className,
      )}
      {...props}
    />
  ),
);
AttachmentTitle.displayName = 'AttachmentTitle';

export type AttachmentDescriptionProps = React.HTMLAttributes<HTMLSpanElement>;

const AttachmentDescription = React.forwardRef<HTMLSpanElement, AttachmentDescriptionProps>(
  ({ className, ...props }, ref) => (
    <span
      ref={ref}
      data-slot="attachment-description"
      className={cn(
        'text-fg3 mt-0.5 block max-w-full min-w-0 truncate text-xs',
        'group-data-[state=error]/attachment:text-fgSerious1',
        className,
      )}
      {...props}
    />
  ),
);
AttachmentDescription.displayName = 'AttachmentDescription';

export type AttachmentActionsProps = React.HTMLAttributes<HTMLDivElement>;

const AttachmentActions = React.forwardRef<HTMLDivElement, AttachmentActionsProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="attachment-actions"
      className={cn(
        'relative z-20 flex shrink-0 items-center',
        'group-data-[orientation=vertical]/attachment:absolute group-data-[orientation=vertical]/attachment:top-2 group-data-[orientation=vertical]/attachment:right-2 group-data-[orientation=vertical]/attachment:gap-1',
        className,
      )}
      {...props}
    />
  ),
);
AttachmentActions.displayName = 'AttachmentActions';

export type AttachmentActionProps = React.ComponentPropsWithoutRef<typeof Button>;

const AttachmentAction = React.forwardRef<React.ComponentRef<typeof Button>, AttachmentActionProps>(
  ({ className, variant = 'ghost', size = 'icon-sm', ...props }, ref) => (
    <Button
      ref={ref}
      data-slot="attachment-action"
      variant={variant}
      size={size}
      className={cn('[&_svg]:size-3', className)}
      {...props}
    />
  ),
);
AttachmentAction.displayName = 'AttachmentAction';

export interface AttachmentTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Renders the trigger as its child element, such as an anchor. */
  asChild?: boolean;
}

const AttachmentTrigger = React.forwardRef<HTMLButtonElement, AttachmentTriggerProps>(
  ({ className, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot.Root : 'button';

    return (
      <Comp
        ref={ref}
        data-slot="attachment-trigger"
        type={asChild ? undefined : (type ?? 'button')}
        className={cn('absolute inset-0 z-10 outline-none', className)}
        {...props}
      />
    );
  },
);
AttachmentTrigger.displayName = 'AttachmentTrigger';

export type AttachmentGroupProps = React.HTMLAttributes<HTMLDivElement>;

const AttachmentGroup = React.forwardRef<HTMLDivElement, AttachmentGroupProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="attachment-group"
      className={cn(
        'flex min-w-0 snap-x snap-mandatory scroll-px-1 gap-3 overflow-x-auto overscroll-x-contain py-1 [scrollbar-width:none]',
        '*:data-[slot=attachment]:flex-none *:data-[slot=attachment]:snap-start [&::-webkit-scrollbar]:hidden',
        className,
      )}
      {...props}
    />
  ),
);
AttachmentGroup.displayName = 'AttachmentGroup';

export {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
};
