import * as React from 'react';
import { AlertDialog as _AlertDialog } from 'radix-ui';

import { CloseIcon } from '../../gen/icons';
import { ForeignLayerFocusRelease, guardForeignLayers } from '../lib/foreign-layers';
import { cn } from '../lib/utils';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { TaskButton } from './TaskButton';

/** @see {@link https://www.radix-ui.com/primitives/docs/components/alert-dialog#root} */
const AlertDialog = _AlertDialog.Root;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/alert-dialog#trigger} */
const AlertDialogTrigger = _AlertDialog.Trigger;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/alert-dialog#portal} */
const AlertDialogPortal = _AlertDialog.Portal;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/alert-dialog#content} */
const AlertDialogContent = React.forwardRef<
  React.ComponentRef<typeof _AlertDialog.Content>,
  React.ComponentPropsWithoutRef<typeof _AlertDialog.Content>
>(({ className, children, ...props }, ref) => {
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay />
      <_AlertDialog.Content
        className={cn(
          'data-[state=open]:animate-contentShow border-separator1 bg-bg1 fixed top-1/2 left-1/2 z-[9999] flex max-h-[85vh] max-w-lg min-w-md translate-x-[-50%] translate-y-[-50%] flex-col gap-4 rounded-md border p-4 focus:outline-hidden',
          className,
        )}
        ref={ref}
        {...props}
        {...guardForeignLayers(props)}
      >
        {children}
        <ForeignLayerFocusRelease />
        <AlertDialogCancel asChild className="dialog-close-button">
          <IconButton label="Close" variant="ghost" tooltip={false}>
            <CloseIcon />
          </IconButton>
        </AlertDialogCancel>
      </_AlertDialog.Content>
    </AlertDialogPortal>
  );
});

/** @see {@link https://www.radix-ui.com/primitives/docs/components/alert-dialog#title} */
const AlertDialogTitle = React.forwardRef<
  React.ComponentRef<typeof _AlertDialog.Content>,
  React.ComponentPropsWithoutRef<typeof _AlertDialog.Content>
>(({ className, children, ...props }, ref) => {
  return (
    <_AlertDialog.Title
      ref={ref}
      className={cn('text-fg0 text-lg font-semibold', className)}
      {...props}
    >
      {children}
    </_AlertDialog.Title>
  );
});

/** @see {@link https://www.radix-ui.com/primitives/docs/components/alert-dialog#description} */
const AlertDialogDescription = React.forwardRef<
  React.ComponentRef<typeof _AlertDialog.Description>,
  React.ComponentPropsWithoutRef<typeof _AlertDialog.Description>
>(({ className, children, ...props }, ref) => {
  return (
    <_AlertDialog.Description
      ref={ref}
      className={cn('text-fg1 text-sm text-pretty [&_strong]:text-fg0', className)}
      {...props}
    >
      {children}
    </_AlertDialog.Description>
  );
});
/** @see {@link https://www.radix-ui.com/primitives/docs/components/alert-dialog#cancel} */
const AlertDialogCancel = _AlertDialog.Cancel;
/** @see {@link https://www.radix-ui.com/primitives/docs/components/alert-dialog#action} */
const AlertDialogAction = _AlertDialog.Action;

/** Standard footer layout for AlertDialogCancelButton / AlertDialogActionButton. */
function AlertDialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex justify-end gap-2 mt-1', className)} {...props} />;
}

/** AlertDialogCancel pre-wired with the standard secondary button styling. */
function AlertDialogCancelButton({
  variant = 'secondary',
  children = 'Cancel',
  ...props
}: React.ComponentPropsWithoutRef<typeof Button>) {
  return (
    <AlertDialogCancel asChild>
      <Button variant={variant} {...props}>
        {children}
      </Button>
    </AlertDialogCancel>
  );
}

/** AlertDialogAction pre-wired with the standard destructive TaskButton styling. */
function AlertDialogActionButton({
  variant = 'destructive',
  ...props
}: React.ComponentPropsWithoutRef<typeof TaskButton>) {
  return (
    <AlertDialogAction asChild>
      <TaskButton variant={variant} {...props} />
    </AlertDialogAction>
  );
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/alert-dialog#overlay} */
const AlertDialogOverlay = React.forwardRef<
  React.ComponentRef<typeof _AlertDialog.AlertDialogOverlay>,
  React.ComponentPropsWithoutRef<typeof _AlertDialog.AlertDialogOverlay>
>(({ className, children, ...props }, ref) => {
  return (
    <_AlertDialog.AlertDialogOverlay
      ref={ref}
      className={cn('dialog-overlay', className)}
      {...props}
    >
      {children}
    </_AlertDialog.AlertDialogOverlay>
  );
});

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogActionButton,
  AlertDialogCancel,
  AlertDialogCancelButton,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
};
