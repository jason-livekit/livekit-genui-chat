'use client';

import * as React from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { CloseIcon } from '../../gen/icons';
import { ForeignLayerFocusRelease, guardForeignLayers } from '../lib/foreign-layers';
import { cn } from '../lib/utils';
import { IconButton } from './IconButton';

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'dialog-overlay grid items-center justify-items-center overflow-y-auto',
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    /** Portal target. Defaults to `document.body` (Radix's default) when omitted. */
    portalContainer?: React.ComponentPropsWithoutRef<typeof DialogPortal>['container'];
    /**
     * Merged onto the full-viewport overlay this content centers within — e.g.
     * `overlayClassName="items-start pt-24"` to pin the dialog a fixed distance from the top
     * instead of the default vertical centering.
     */
    overlayClassName?: string;
  }
>(({ className, children, portalContainer: container, overlayClassName, ...props }, ref) => (
  <DialogPortal container={container}>
    <DialogOverlay className={overlayClassName}>
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          'dialog-layout',
          'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
          'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:slide-out-to-top-8',
          'border-separator1 bg-bg1 relative z-[9999] my-8 flex w-full max-w-lg flex-col rounded-md border outline-hidden drop-shadow-lg duration-200',
          className,
        )}
        {...props}
        {...guardForeignLayers(props)}
      >
        {children}
        <ForeignLayerFocusRelease />
        <DialogPrimitive.Close asChild className="dialog-close-button">
          <IconButton label="Close" variant="ghost" tooltip={false}>
            <CloseIcon />
          </IconButton>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogOverlay>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('col-[full]! flex flex-col gap-2 p-4 px-6', className)} {...props} />
);
DialogHeader.displayName = 'DialogHeader';

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('col-[full]! flex justify-end gap-2 p-4 px-6 pb-6', className)} {...props} />
);
DialogFooter.displayName = 'DialogFooter';

const DialogTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-fg0 text-lg font-semibold', className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-fg1 text-sm text-pretty', className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
};
