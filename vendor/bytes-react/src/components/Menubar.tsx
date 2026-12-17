'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Menubar as MenubarPrimitive } from 'radix-ui';

import { CheckIcon, ChevronRightSmallIcon, CirclePlaceholderOnIcon } from '../../gen/icons';
import { overlayContentAnimationStyles, overlayContentStyles } from '../lib/overlay-styles';

/**
 * Enter-only animation for a menubar menu.
 *
 * The shared `overlayContentAnimationStyles` includes an exit animation. Radix keeps closing
 * content mounted for the length of that animation, and while the old menu lingers it takes focus
 * back from the menu that just opened — which stops the bar switching between menus by hover or
 * arrow key. Verified by rendering an unstyled Radix menubar with only these classes applied.
 *
 * shadcn omits the exit animation on menubar content for the same reason, while keeping it on the
 * submenu, which is never swapped for a sibling.
 */
const menubarContentAnimationStyles = [
  'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
  'data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2',
  'data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
].join(' ');
import { cn } from '../lib/utils';

/**
 * A persistent horizontal bar of menus, like an application menu bar. The bar is one tab stop:
 * Left and Right move along the triggers, and Enter, Space, or ArrowDown opens the focused menu.
 *
 * Reach for `DropdownMenu` when there is only one menu.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#root}
 */
const Menubar = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.Root>
>(({ className, ...props }, ref) => (
  <MenubarPrimitive.Root
    ref={ref}
    data-slot="menubar"
    className={cn(
      'border-separator1 bg-bg1 flex h-9 items-center gap-1 rounded border p-1',
      className,
    )}
    {...props}
  />
));
Menubar.displayName = 'Menubar';

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#menu} */
const MenubarMenu = MenubarPrimitive.Menu;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#group} */
const MenubarGroup = MenubarPrimitive.Group;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#portal} */
const MenubarPortal = MenubarPrimitive.Portal;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#sub} */
const MenubarSub = MenubarPrimitive.Sub;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#radiogroup} */
const MenubarRadioGroup = MenubarPrimitive.RadioGroup;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#trigger} */
const MenubarTrigger = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <MenubarPrimitive.Trigger
    ref={ref}
    data-slot="menubar-trigger"
    className={cn(
      'text-fg1 flex cursor-default items-center rounded px-3 py-1 text-xs font-medium outline-hidden select-none',
      'focus:bg-bg3 data-[state=open]:bg-bg3',
      'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 focus-visible:ring-1 focus-visible:ring-offset-2',
      className,
    )}
    {...props}
  />
));
MenubarTrigger.displayName = 'MenubarTrigger';

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#content} */
const MenubarContent = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.Content>
>(({ className, align = 'start', alignOffset = -4, sideOffset = 8, ...props }, ref) => (
  <MenubarPrimitive.Portal>
    <MenubarPrimitive.Content
      ref={ref}
      data-slot="menubar-content"
      align={align}
      alignOffset={alignOffset}
      sideOffset={sideOffset}
      className={cn(
        overlayContentStyles,
        menubarContentAnimationStyles,
        // The shared chrome clips overflow to the rounded corners, which would clip a submenu
        // rendered inside this element. Items sit inside the p-1 inset and never reach the corner
        // radius, so dropping the clip costs nothing visually.
        'overflow-visible',
        className,
      )}
      {...props}
    />
  </MenubarPrimitive.Portal>
));
MenubarContent.displayName = 'MenubarContent';

export interface MenubarSubTriggerProps extends React.ComponentPropsWithoutRef<
  typeof MenubarPrimitive.SubTrigger
> {
  /** Indents the label to align with items that reserve room for a check or radio indicator. */
  inset?: boolean;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#subtrigger} */
const MenubarSubTrigger = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.SubTrigger>,
  MenubarSubTriggerProps
>(({ className, inset, children, ...props }, ref) => (
  <MenubarPrimitive.SubTrigger
    ref={ref}
    data-slot="menubar-sub-trigger"
    className={cn(
      'focus:bg-bg3 data-[state=open]:bg-bg3 flex cursor-default items-center rounded px-2 py-1.5 text-xs outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50',
      inset && 'pl-8',
      className,
    )}
    {...props}
  >
    {children}
    <ChevronRightSmallIcon aria-hidden className="ml-auto size-4" />
  </MenubarPrimitive.SubTrigger>
));
MenubarSubTrigger.displayName = 'MenubarSubTrigger';

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#subcontent} */
const MenubarSubContent = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.SubContent>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.SubContent>
>(({ className, ...props }, ref) => (
  <MenubarPrimitive.SubContent
    ref={ref}
    data-slot="menubar-sub-content"
    className={cn(
      overlayContentStyles,
      overlayContentAnimationStyles,
      'overflow-visible',
      className,
    )}
    {...props}
  />
));
MenubarSubContent.displayName = 'MenubarSubContent';

// Third copy of this table, after DropdownMenu and ContextMenu. Consolidating it into
// lib/overlay-styles.ts is the obvious next step, but it touches DropdownMenu — a component every
// app already uses — so it belongs in its own PR against a merged baseline, not here.
const menubarItemVariants = cva(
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

export interface MenubarItemProps
  extends
    React.ComponentPropsWithoutRef<typeof MenubarPrimitive.Item>,
    VariantProps<typeof menubarItemVariants> {
  /** Indents the label to align with items that reserve room for a check or radio indicator. */
  inset?: boolean;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#item} */
const MenubarItem = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Item>,
  MenubarItemProps
>(({ className, inset, variant, ...props }, ref) => (
  <MenubarPrimitive.Item
    ref={ref}
    data-slot="menubar-item"
    className={cn('group', menubarItemVariants({ variant }), inset && 'pl-8', className)}
    {...props}
  />
));
MenubarItem.displayName = 'MenubarItem';

export interface MenubarCheckboxItemProps extends React.ComponentPropsWithoutRef<
  typeof MenubarPrimitive.CheckboxItem
> {
  /** Replaces the default checkmark shown when the item is checked. */
  ItemIndicator?: React.ReactNode;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#checkboxitem} */
const MenubarCheckboxItem = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.CheckboxItem>,
  MenubarCheckboxItemProps
>(({ className, children, checked, ItemIndicator, ...props }, ref) => (
  <MenubarPrimitive.CheckboxItem
    ref={ref}
    data-slot="menubar-checkbox-item"
    className={cn(
      'focus:bg-bg3 focus:text-fg1 text-fg1 relative flex cursor-default items-center rounded py-1.5 pr-2 pl-8 text-xs transition-colors outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50',
      className,
    )}
    checked={checked}
    {...props}
  >
    <span className="absolute left-2 flex size-3.5 items-center justify-center">
      <MenubarPrimitive.ItemIndicator>
        {ItemIndicator ?? <CheckIcon aria-hidden className="size-4" />}
      </MenubarPrimitive.ItemIndicator>
    </span>
    {children}
  </MenubarPrimitive.CheckboxItem>
));
MenubarCheckboxItem.displayName = 'MenubarCheckboxItem';

export interface MenubarRadioItemProps extends React.ComponentPropsWithoutRef<
  typeof MenubarPrimitive.RadioItem
> {
  /** Replaces the default dot shown when the item is selected. */
  ItemIndicator?: React.ReactNode;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#radioitem} */
const MenubarRadioItem = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.RadioItem>,
  MenubarRadioItemProps
>(({ className, children, ItemIndicator, ...props }, ref) => (
  <MenubarPrimitive.RadioItem
    ref={ref}
    data-slot="menubar-radio-item"
    className={cn(
      'focus:bg-bg3 focus:text-fg1 text-fg1 relative flex cursor-default items-center rounded py-1.5 pr-2 pl-8 text-xs transition-colors outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50',
      className,
    )}
    {...props}
  >
    <span className="absolute left-2 flex size-3.5 items-center justify-center">
      <MenubarPrimitive.ItemIndicator>
        {ItemIndicator ?? <CirclePlaceholderOnIcon aria-hidden className="size-4 fill-current" />}
      </MenubarPrimitive.ItemIndicator>
    </span>
    {children}
  </MenubarPrimitive.RadioItem>
));
MenubarRadioItem.displayName = 'MenubarRadioItem';

export interface MenubarLabelProps extends React.ComponentPropsWithoutRef<
  typeof MenubarPrimitive.Label
> {
  /** Indents the label to align with items that reserve room for a check or radio indicator. */
  inset?: boolean;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#label} */
const MenubarLabel = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Label>,
  MenubarLabelProps
>(({ className, inset, ...props }, ref) => (
  <MenubarPrimitive.Label
    ref={ref}
    data-slot="menubar-label"
    className={cn('text-fg3 px-2 py-1.5 text-xs font-semibold', inset && 'pl-8', className)}
    {...props}
  />
));
MenubarLabel.displayName = 'MenubarLabel';

/** @see {@link https://www.radix-ui.com/primitives/docs/components/menubar#separator} */
const MenubarSeparator = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <MenubarPrimitive.Separator
    ref={ref}
    data-slot="menubar-separator"
    className={cn('bg-separator1 -mx-1 my-1 h-px', className)}
    {...props}
  />
));
MenubarSeparator.displayName = 'MenubarSeparator';

export type MenubarShortcutProps = React.HTMLAttributes<HTMLSpanElement>;

/**
 * Trailing keyboard hint for an item. Decorative — it does not bind the shortcut, so wire the same
 * key handler up yourself.
 */
const MenubarShortcut = ({ className, ...props }: MenubarShortcutProps) => (
  <span
    data-slot="menubar-shortcut"
    className={cn('ml-auto pl-4 text-xs tracking-widest opacity-60', className)}
    {...props}
  />
);
MenubarShortcut.displayName = 'MenubarShortcut';

export {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarLabel,
  MenubarMenu,
  MenubarPortal,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
};
