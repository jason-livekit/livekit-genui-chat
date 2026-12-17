'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { ContextMenu as ContextMenuPrimitive } from 'radix-ui';

import { CheckIcon, ChevronRightSmallIcon, CirclePlaceholderOnIcon } from '../../gen/icons';
import { overlayContentAnimationStyles, overlayContentStyles } from '../lib/overlay-styles';
import { cn } from '../lib/utils';

/**
 * A menu opened by right-clicking (or long-pressing) a region of the page.
 *
 * Visually identical to `DropdownMenu` — both share the overlay chrome from
 * `lib/overlay-styles.ts`. Reach for `DropdownMenu` when a visible control opens the menu, and
 * `ContextMenu` when the menu is a secondary action on content the user already sees.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#root}
 */
const ContextMenu = ContextMenuPrimitive.Root;

/**
 * Wraps the region that responds to a right-click. Renders a `span` by default; use `asChild` to
 * make an existing element the trigger without adding a wrapper.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#trigger}
 */
const ContextMenuTrigger = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <ContextMenuPrimitive.Trigger
    ref={ref}
    data-slot="context-menu-trigger"
    className={cn(
      'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 focus-visible:ring-1 focus-visible:ring-offset-2 focus-visible:outline-hidden',
      className,
    )}
    {...props}
  />
));
ContextMenuTrigger.displayName = ContextMenuPrimitive.Trigger.displayName;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#group} */
const ContextMenuGroup = ContextMenuPrimitive.Group;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#portal} */
const ContextMenuPortal = ContextMenuPrimitive.Portal;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#sub} */
const ContextMenuSub = ContextMenuPrimitive.Sub;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#radiogroup} */
const ContextMenuRadioGroup = ContextMenuPrimitive.RadioGroup;

export interface ContextMenuSubTriggerProps extends React.ComponentPropsWithoutRef<
  typeof ContextMenuPrimitive.SubTrigger
> {
  /** Indents the label to align with items that reserve room for a check or radio indicator. */
  inset?: boolean;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#subtrigger} */
const ContextMenuSubTrigger = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.SubTrigger>,
  ContextMenuSubTriggerProps
>(({ className, inset, children, ...props }, ref) => (
  <ContextMenuPrimitive.SubTrigger
    ref={ref}
    data-slot="context-menu-sub-trigger"
    className={cn(
      'focus:bg-bg3 data-[state=open]:bg-bg3 flex cursor-default items-center rounded px-2 py-1.5 text-xs outline-hidden select-none focus:outline-hidden data-disabled:pointer-events-none data-disabled:opacity-50',
      inset && 'pl-8',
      className,
    )}
    {...props}
  >
    {children}
    <ChevronRightSmallIcon aria-hidden className="ml-auto size-4" />
  </ContextMenuPrimitive.SubTrigger>
));
ContextMenuSubTrigger.displayName = ContextMenuPrimitive.SubTrigger.displayName;

/**
 * Portalled for the same reason as `ContextMenuContent`: the shared overlay chrome clips overflow
 * to the rounded corners, so an un-portalled submenu would render inside its parent menu and be
 * clipped out of view.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#subcontent}
 */
const ContextMenuSubContent = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.SubContent>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.SubContent>
>(({ className, ...props }, ref) => (
  <ContextMenuPrimitive.Portal>
    <ContextMenuPrimitive.SubContent
      ref={ref}
      data-slot="context-menu-sub-content"
      className={cn(overlayContentStyles, overlayContentAnimationStyles, className)}
      collisionPadding={16}
      {...props}
    />
  </ContextMenuPrimitive.Portal>
));
ContextMenuSubContent.displayName = ContextMenuPrimitive.SubContent.displayName;

/**
 * The menu surface. Portalled by default, and positioned at the pointer rather than relative to the
 * trigger — which is why Radix omits `side`, `sideOffset`, and `align` here.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#content}
 */
const ContextMenuContent = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Content>
>(({ className, ...props }, ref) => (
  <ContextMenuPrimitive.Portal>
    <ContextMenuPrimitive.Content
      ref={ref}
      data-slot="context-menu-content"
      className={cn(overlayContentStyles, overlayContentAnimationStyles, className)}
      collisionPadding={16}
      {...props}
    />
  </ContextMenuPrimitive.Portal>
));
ContextMenuContent.displayName = ContextMenuPrimitive.Content.displayName;

// Mirrors `dropdownMenuItemVariants` in DropdownMenu.tsx so both menus highlight identically. Once
// Menubar lands and there are three copies, lift this into lib/overlay-styles.ts.
const contextMenuItemVariants = cva(
  [
    'focus:bg-bg3 relative flex cursor-pointer items-center rounded px-2 py-1.5 text-xs outline-hidden transition-colors select-none data-disabled:pointer-events-none data-disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        primary:
          'text-fg0 data-disabled:bg-separator2 data-[highlighted]:bg-bgAccentPrimary1 data-[highlighted]:text-fgAccentPrimary1 dark:data-[highlighted]:bg-bgAccentPrimary2',
        secondary: 'text-fg1',
        destructive:
          'text-fgSerious1 focus-visible:ring-fgSerious1 active:bg-bgSerious2 data-[highlighted]:bg-bgSerious1 dark:data-[highlighted]:bg-bgSerious2',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  },
);

export interface ContextMenuItemProps
  extends
    React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Item>,
    VariantProps<typeof contextMenuItemVariants> {
  /** Indents the label to align with items that reserve room for a check or radio indicator. */
  inset?: boolean;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#item} */
const ContextMenuItem = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Item>,
  ContextMenuItemProps
>(({ className, inset, variant, ...props }, ref) => (
  <ContextMenuPrimitive.Item
    ref={ref}
    data-slot="context-menu-item"
    className={cn('group', contextMenuItemVariants({ variant }), inset && 'pl-8', className)}
    {...props}
  />
));
ContextMenuItem.displayName = ContextMenuPrimitive.Item.displayName;

export interface ContextMenuCheckboxItemProps extends React.ComponentPropsWithoutRef<
  typeof ContextMenuPrimitive.CheckboxItem
> {
  /** Replaces the default checkmark shown when the item is checked. */
  ItemIndicator?: React.ReactNode;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#checkboxitem} */
const ContextMenuCheckboxItem = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.CheckboxItem>,
  ContextMenuCheckboxItemProps
>(({ className, children, checked, ItemIndicator, ...props }, ref) => (
  <ContextMenuPrimitive.CheckboxItem
    ref={ref}
    data-slot="context-menu-checkbox-item"
    className={cn(
      'focus:bg-bg3 focus:text-fg1 text-fg1 relative flex cursor-default items-center rounded py-1.5 pr-2 pl-8 text-xs transition-colors outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50',
      className,
    )}
    checked={checked}
    {...props}
  >
    <span className="absolute left-2 flex size-3.5 items-center justify-center">
      <ContextMenuPrimitive.ItemIndicator>
        {ItemIndicator ?? <CheckIcon aria-hidden className="size-4" />}
      </ContextMenuPrimitive.ItemIndicator>
    </span>
    {children}
  </ContextMenuPrimitive.CheckboxItem>
));
ContextMenuCheckboxItem.displayName = ContextMenuPrimitive.CheckboxItem.displayName;

export interface ContextMenuRadioItemProps extends React.ComponentPropsWithoutRef<
  typeof ContextMenuPrimitive.RadioItem
> {
  /** Replaces the default dot shown when the item is selected. */
  ItemIndicator?: React.ReactNode;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#radioitem} */
const ContextMenuRadioItem = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.RadioItem>,
  ContextMenuRadioItemProps
>(({ className, children, ItemIndicator, ...props }, ref) => (
  <ContextMenuPrimitive.RadioItem
    ref={ref}
    data-slot="context-menu-radio-item"
    className={cn(
      'focus:bg-bg3 focus:text-fg1 text-fg1 relative flex cursor-default items-center rounded py-1.5 pr-2 pl-8 text-xs transition-colors outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50',
      className,
    )}
    {...props}
  >
    <span className="absolute left-2 flex size-3.5 items-center justify-center">
      <ContextMenuPrimitive.ItemIndicator>
        {ItemIndicator ?? <CirclePlaceholderOnIcon aria-hidden className="size-4 fill-current" />}
      </ContextMenuPrimitive.ItemIndicator>
    </span>
    {children}
  </ContextMenuPrimitive.RadioItem>
));
ContextMenuRadioItem.displayName = ContextMenuPrimitive.RadioItem.displayName;

export interface ContextMenuLabelProps extends React.ComponentPropsWithoutRef<
  typeof ContextMenuPrimitive.Label
> {
  /** Indents the label to align with items that reserve room for a check or radio indicator. */
  inset?: boolean;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#label} */
const ContextMenuLabel = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Label>,
  ContextMenuLabelProps
>(({ className, inset, ...props }, ref) => (
  <ContextMenuPrimitive.Label
    ref={ref}
    data-slot="context-menu-label"
    className={cn('text-fg3 px-2 py-1.5 text-xs font-semibold', inset && 'pl-8', className)}
    {...props}
  />
));
ContextMenuLabel.displayName = ContextMenuPrimitive.Label.displayName;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/context-menu#separator} */
const ContextMenuSeparator = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <ContextMenuPrimitive.Separator
    ref={ref}
    data-slot="context-menu-separator"
    className={cn('bg-separator1 -mx-1 my-1 h-px', className)}
    {...props}
  />
));
ContextMenuSeparator.displayName = ContextMenuPrimitive.Separator.displayName;

export type ContextMenuShortcutProps = React.HTMLAttributes<HTMLSpanElement>;

/**
 * Trailing keyboard hint for an item. Decorative — it does not bind the shortcut, so wire the same
 * key handler up yourself.
 */
const ContextMenuShortcut = ({ className, ...props }: ContextMenuShortcutProps) => (
  <span
    data-slot="context-menu-shortcut"
    className={cn('ml-auto pl-4 text-xs tracking-widest opacity-60', className)}
    {...props}
  />
);
ContextMenuShortcut.displayName = 'ContextMenuShortcut';

export {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuPortal,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
};
