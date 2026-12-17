'use client';

import * as React from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { CloseIcon } from '../../gen/icons';
import { ForeignLayerFocusRelease, guardForeignLayers } from '../lib/foreign-layers';
import { cn } from '../lib/utils';

type SheetSide = 'top' | 'bottom' | 'left' | 'right';

interface SheetContentProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  side?: SheetSide;
  /** Drops the built-in corner close button, for content that renders its own (via SheetClose). */
  hideCloseButton?: boolean;
  /**
   * Drops the dimmed scrim behind the sheet, leaving the page visible and clickable. For an
   * inspector-style sheet that sits alongside the content it describes — pair it with
   * `<Sheet modal={false}>`, or the scrim's absence will be the only thing that changes.
   */
  hideOverlay?: boolean;
  /**
   * Skips the open animation on the content and the overlay, for a sheet that restores an
   * already-open state (a refresh, back-navigation) rather than opening anew. The close
   * animation still plays.
   */
  skipOpenAnimation?: boolean;
}

const Sheet = DialogPrimitive.Root;

const SheetTrigger = DialogPrimitive.Trigger;

const SheetPortal = DialogPrimitive.Portal;

const SheetClose = DialogPrimitive.Close;

const SheetOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay ref={ref} className={cn('dialog-overlay', className)} {...props} />
));
SheetOverlay.displayName = DialogPrimitive.Overlay.displayName;

const SheetContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  SheetContentProps
>(
  (
    {
      side = 'right',
      className,
      children,
      hideCloseButton = false,
      hideOverlay = false,
      skipOpenAnimation = false,
      ...props
    },
    ref,
  ) => {
    // Enter and exit animations are separate classes so skipOpenAnimation can drop the enter
    // half entirely. Overriding it with `data-[state=open]:animate-none` does not work: the
    // compiled stylesheet emits `animate-in` after `animate-none`, so the animation still plays.
    const enterAnimationClasses = {
      top: 'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top',
      bottom:
        'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom',
      left: 'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-left',
      right:
        'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-right',
    };
    const exitAnimationClasses = {
      top: 'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top',
      bottom:
        'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom',
      left: 'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-left',
      right:
        'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-right',
    };

    // Positioning classes based on side
    const sidePositionClasses = {
      top: 'inset-x-0 top-0 w-full max-w-screen mt-0 border-x-none',
      bottom: 'inset-x-0 bottom-0 w-full max-w-screen mb-0 border-x-none',
      left: 'inset-y-0 left-0 h-full max-h-screen ml-0 border-y-none',
      right: 'inset-y-0 right-0 h-full max-h-screen mr-0 border-y-none',
    };

    return (
      <SheetPortal>
        {/* The overlay's enter animation is baked into the `dialog-overlay` utility, so it is
            overridden rather than dropped; `animate-none` wins there because the utility sorts
            earlier in the stylesheet. */}
        {!hideOverlay && (
          <SheetOverlay
            className={skipOpenAnimation ? 'data-[state=open]:animate-none' : undefined}
          />
        )}
        <DialogPrimitive.Content
          ref={ref}
          className={cn(
            'bg-bg1 fixed z-[9999] flex flex-col border shadow-lg outline-hidden',
            !skipOpenAnimation && enterAnimationClasses[side],
            exitAnimationClasses[side],
            sidePositionClasses[side],
            'duration-300',
            className,
          )}
          {...props}
          {...guardForeignLayers(props)}
        >
          {children}
          <ForeignLayerFocusRelease />
          {!hideCloseButton && (
            <DialogPrimitive.Close className="data-[state=open]:bg-fgAccentPrimary1 absolute top-4 right-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none">
              <CloseIcon className="text-fg3 h-4 w-4" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          )}
        </DialogPrimitive.Content>
      </SheetPortal>
    );
  },
);
SheetContent.displayName = 'SheetContent';

const SheetHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col gap-1.5 p-6', className)} {...props} />
);
SheetHeader.displayName = 'SheetHeader';

const SheetFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex justify-end gap-2 p-6', className)} {...props} />
);
SheetFooter.displayName = 'SheetFooter';

const SheetTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-fg0 text-lg font-semibold', className)}
    {...props}
  />
));
SheetTitle.displayName = DialogPrimitive.Title.displayName;

const SheetDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-fg3 text-sm text-pretty', className)}
    {...props}
  />
));
SheetDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  type SheetSide,
};
