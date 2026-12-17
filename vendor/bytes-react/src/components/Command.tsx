'use client';

import * as React from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { ArrowCornerDownLeftIcon, SearchIcon, Spinner } from '@repo/bytes-react';
import { Command as CommandPrimitive } from 'cmdk';

import { cn } from '../lib/utils';
import { Dialog, DialogContent } from './Dialog';
import { EmptyStateGraphic, type EmptyStateGraphicProps } from './EmptyStateGraphic';

/** cmdk wrapper styled to match Combobox. Filtering is disabled by default (see the `HACK` note below) — pass `onValueChange` on `CommandInput` and filter results yourself. */
const Command = React.forwardRef<
  React.ComponentRef<typeof CommandPrimitive>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive>
>(({ className, ...props }, ref) => (
  <CommandPrimitive
    shouldFilter={false} // HACK: https://github.com/pacocoursey/cmdk/issues/267
    ref={ref}
    className={cn(
      'bg-bg1 text-fg1 flex h-full w-full flex-col overflow-hidden rounded-md',
      className,
    )}
    {...props}
  />
));
Command.displayName = CommandPrimitive.displayName;

/**
 * `Command` rendered inside a `Dialog`. Has no built-in trigger — pass
 * `open`/`onOpenChange` (typically from a keyboard shortcut) to control it,
 * the same as any other controlled `Dialog`.
 */
const CommandDialog = ({ children, ...props }: DialogPrimitive.DialogProps) => {
  return (
    <Dialog {...props}>
      <DialogPrimitive.Title hidden>Search within project</DialogPrimitive.Title>
      {/* Override the default close-button position for the uniquely short dialog */}
      <DialogContent
        className="block! max-w-2xl overflow-hidden [&>button[aria-label=Close]]:top-2.5 [&>button[aria-label=Close]]:right-2.5"
        overlayClassName="items-start pt-[15vh]"
      >
        <Command className="**:[[cmdk-group-heading]]:text-fg4 [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 **:[[cmdk-group-heading]]:font-medium **:[[cmdk-input]]:h-12">
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  );
};

/** `isLoading` is a bytes-specific addition (not part of cmdk's own API) — swaps the leading search icon for a spinner. */
const CommandInput = React.forwardRef<
  React.ComponentRef<typeof CommandPrimitive.Input> & { isLoading?: boolean },
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Input> & { isLoading?: boolean }
>(({ className, isLoading, ...props }, ref) => (
  <div className="border-separator1 flex items-center gap-2.5 border-b px-5" cmdk-input-wrapper="">
    {isLoading ? (
      <Spinner className="size-4 shrink-0" />
    ) : (
      <SearchIcon className="size-4 shrink-0" />
    )}
    <CommandPrimitive.Input
      ref={ref}
      className={cn(
        'placeholder:text-fg4 flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  </div>
));

CommandInput.displayName = CommandPrimitive.Input.displayName;

const CommandList = React.forwardRef<
  React.ComponentRef<typeof CommandPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.List>
>(({ className, ...props }, ref) => (
  <CommandPrimitive.List
    ref={ref}
    className={cn('max-h-[300px] overflow-x-hidden overflow-y-auto outline-hidden', className)}
    {...props}
  />
));

CommandList.displayName = CommandPrimitive.List.displayName;

const CommandEmpty = React.forwardRef<
  React.ComponentRef<typeof CommandPrimitive.Empty>,
  Omit<React.ComponentPropsWithoutRef<typeof CommandPrimitive.Empty>, 'children'> &
    EmptyStateGraphicProps
>(({ className, icon, variant, headline, description, buttons, ...props }, ref) => (
  <CommandPrimitive.Empty ref={ref} className={cn('pt-3 pb-10', className)} {...props}>
    <EmptyStateGraphic
      icon={icon}
      variant={variant}
      headline={headline}
      description={description}
      buttons={buttons}
    />
  </CommandPrimitive.Empty>
));

CommandEmpty.displayName = CommandPrimitive.Empty.displayName;

const CommandGroup = React.forwardRef<
  React.ComponentRef<typeof CommandPrimitive.Group>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Group>
>(({ className, heading, ...props }, ref) => (
  <CommandPrimitive.Group
    ref={ref}
    heading={heading != null && <div className="flex items-center gap-1.5">{heading}</div>}
    className={cn(
      'text-fg1 **:[[cmdk-group-heading]]:text-fg3 overflow-hidden pt-2 pb-3 px-0 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:px-4.5 **:[[cmdk-group-heading]]:my-1',
      className,
    )}
    {...props}
  />
));

CommandGroup.displayName = CommandPrimitive.Group.displayName;

const CommandSeparator = React.forwardRef<
  React.ComponentRef<typeof CommandPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <CommandPrimitive.Separator
    ref={ref}
    className={cn('bg-separator1 -mx-1 mb-1 h-px', className)}
    {...props}
  />
));
CommandSeparator.displayName = CommandPrimitive.Separator.displayName;

const CommandItem = React.forwardRef<
  React.ComponentRef<typeof CommandPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Item> & {
    /** Rendered before the label. Sized/positioned by the item itself — pass the icon component, not a rendered element. */
    icon?: React.ComponentType<{ className?: string }>;
  }
>(({ className, icon: Icon, children, ...props }, ref) => (
  <CommandPrimitive.Item
    ref={ref}
    className={cn(
      'group data-[selected=true]:bg-bg3 relative flex cursor-default items-center gap-2 px-4.5 py-2 text-fg2 text-sm outline-hidden select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-[selected=true]:text-fg0',
      className,
    )}
    {...props}
  >
    {Icon && <Icon className="size-5 shrink-0" />}
    <span className="w-full truncate">{children}</span>
    <ArrowCornerDownLeftIcon className="text-fg4 size-4! opacity-0 group-data-[selected=true]:opacity-100" />
  </CommandPrimitive.Item>
));

CommandItem.displayName = CommandPrimitive.Item.displayName;

const CommandShortcut = ({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) => {
  return <span className={cn('text-fg2 ml-auto text-xs tracking-widest', className)} {...props} />;
};
CommandShortcut.displayName = 'CommandShortcut';

export {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
};
