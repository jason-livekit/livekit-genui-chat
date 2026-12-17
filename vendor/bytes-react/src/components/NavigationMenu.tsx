'use client';

import * as React from 'react';
import { cva } from 'class-variance-authority';
import { NavigationMenu as NavigationMenuPrimitive } from 'radix-ui';

import { ChevronBottomIcon } from '../../gen/icons';
import { cn } from '../lib/utils';

/**
 * Shared styling for a navigation menu trigger. Exported so a `NavigationMenuLink` that sits
 * alongside triggers — a top-level link with no menu behind it — can match them exactly.
 */
export const navigationMenuTriggerStyle = cva([
  'group text-fg1 inline-flex h-9 w-max items-center justify-center gap-1 rounded px-3 py-2',
  'text-xs font-medium transition-colors',
  'hover:bg-bg2 focus:bg-bg2 focus:outline-hidden',
  'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 focus-visible:ring-1 focus-visible:ring-offset-2',
  'disabled:pointer-events-none disabled:opacity-50',
  'data-[state=open]:bg-bg2 data-[state=open]:text-fg0',
  'data-[active]:bg-bg2 data-[active]:text-fg0',
]);

/**
 * A collection of navigation links, with optional panels of secondary links behind each item.
 *
 * Use NavigationMenu for site or app navigation — the items lead somewhere. Use `Menubar` for an
 * application menu bar whose items are commands, and `DropdownMenu` for a single menu of actions.
 *
 * The root renders its own `NavigationMenuViewport`, so panels share one animated surface that
 * resizes between items rather than each panel drawing its own.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/navigation-menu}
 */
const NavigationMenu = React.forwardRef<
  React.ComponentRef<typeof NavigationMenuPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Root>
>(({ className, children, ...props }, ref) => (
  <NavigationMenuPrimitive.Root
    ref={ref}
    data-slot="navigation-menu"
    className={cn(
      'group/navigation-menu relative z-10 flex max-w-max flex-1 items-center justify-center',
      'data-[orientation=vertical]:block',
      className,
    )}
    {...props}
  >
    {children}
    <NavigationMenuViewport />
  </NavigationMenuPrimitive.Root>
));
NavigationMenu.displayName = 'NavigationMenu';

/** @see {@link https://www.radix-ui.com/primitives/docs/components/navigation-menu#list} */
const NavigationMenuList = React.forwardRef<
  React.ComponentRef<typeof NavigationMenuPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.List>
>(({ className, ...props }, ref) => (
  <NavigationMenuPrimitive.List
    ref={ref}
    data-slot="navigation-menu-list"
    className={cn(
      'group flex flex-1 list-none items-center justify-center gap-1',
      // Radix treats `orientation` as a keyboard and ARIA concern only, leaving layout to us.
      'data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch',
      className,
    )}
    {...props}
  />
));
NavigationMenuList.displayName = 'NavigationMenuList';

/** @see {@link https://www.radix-ui.com/primitives/docs/components/navigation-menu#item} */
const NavigationMenuItem = NavigationMenuPrimitive.Item;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/navigation-menu#trigger} */
const NavigationMenuTrigger = React.forwardRef<
  React.ComponentRef<typeof NavigationMenuPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <NavigationMenuPrimitive.Trigger
    ref={ref}
    data-slot="navigation-menu-trigger"
    className={cn(navigationMenuTriggerStyle(), className)}
    {...props}
  >
    {children}
    <ChevronBottomIcon aria-hidden className="dropdown-chevron" />
  </NavigationMenuPrimitive.Trigger>
));
NavigationMenuTrigger.displayName = 'NavigationMenuTrigger';

/**
 * A panel of links behind one item.
 *
 * The animation keys off Radix's `data-motion` attribute rather than `data-state`. Radix sets
 * `from-start` / `to-end` and so on to describe which direction the panel is travelling as the user
 * moves between items, which is what makes one panel slide out while its neighbour slides in.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/navigation-menu#content}
 */
const NavigationMenuContent = React.forwardRef<
  React.ComponentRef<typeof NavigationMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Content>
>(({ className, ...props }, ref) => (
  <NavigationMenuPrimitive.Content
    ref={ref}
    data-slot="navigation-menu-content"
    className={cn(
      'top-0 left-0 w-full p-2 md:absolute md:w-auto',
      'data-[motion^=from-]:animate-in data-[motion^=to-]:animate-out',
      'data-[motion^=from-]:fade-in data-[motion^=to-]:fade-out',
      'data-[motion=from-end]:slide-in-from-right-52 data-[motion=from-start]:slide-in-from-left-52',
      'data-[motion=to-end]:slide-out-to-right-52 data-[motion=to-start]:slide-out-to-left-52',
      'motion-reduce:animate-none',
      className,
    )}
    {...props}
  />
));
NavigationMenuContent.displayName = 'NavigationMenuContent';

/**
 * The single surface every panel renders into. It animates its own width and height between items
 * using the `--radix-navigation-menu-viewport-*` variables, so panels of different sizes resize
 * smoothly instead of popping.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/navigation-menu#viewport}
 */
const NavigationMenuViewport = React.forwardRef<
  React.ComponentRef<typeof NavigationMenuPrimitive.Viewport>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Viewport>
>(({ className, ...props }, ref) => (
  <div
    className={cn(
      'absolute top-full left-0 flex justify-center',
      // A vertical menu opens beside the list rather than beneath it.
      'group-data-[orientation=vertical]/navigation-menu:top-0',
      'group-data-[orientation=vertical]/navigation-menu:left-full',
    )}
  >
    <NavigationMenuPrimitive.Viewport
      ref={ref}
      data-slot="navigation-menu-viewport"
      className={cn(
        'border-separator1 bg-bg2 text-fg1 relative mt-1.5 rounded border drop-shadow-md',
        'group-data-[orientation=vertical]/navigation-menu:mt-0',
        'group-data-[orientation=vertical]/navigation-menu:ml-1.5',
        'h-[var(--radix-navigation-menu-viewport-height)] w-full origin-top overflow-hidden',
        'md:w-[var(--radix-navigation-menu-viewport-width)]',
        'data-[state=open]:animate-in data-[state=closed]:animate-out',
        'data-[state=open]:zoom-in-90 data-[state=closed]:zoom-out-95',
        'motion-reduce:animate-none',
        className,
      )}
      {...props}
    />
  </div>
));
NavigationMenuViewport.displayName = 'NavigationMenuViewport';

/**
 * A link inside a panel. Pass `active` to mark the current page — it maps to `aria-current` and the
 * `data-active` styling hook.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/navigation-menu#link}
 */
const NavigationMenuLink = React.forwardRef<
  React.ComponentRef<typeof NavigationMenuPrimitive.Link>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Link>
>(({ className, ...props }, ref) => (
  <NavigationMenuPrimitive.Link
    ref={ref}
    data-slot="navigation-menu-link"
    className={cn(
      'hover:bg-bg3 focus:bg-bg3 data-[active]:bg-bg3 block rounded p-2 transition-colors outline-hidden select-none',
      'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg2 focus-visible:ring-1 focus-visible:ring-offset-2',
      className,
    )}
    {...props}
  />
));
NavigationMenuLink.displayName = 'NavigationMenuLink';

/**
 * An optional arrow that tracks the open item, tying the viewport back to the trigger it belongs to.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/navigation-menu#indicator}
 */
const NavigationMenuIndicator = React.forwardRef<
  React.ComponentRef<typeof NavigationMenuPrimitive.Indicator>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Indicator>
>(({ className, ...props }, ref) => (
  <NavigationMenuPrimitive.Indicator
    ref={ref}
    data-slot="navigation-menu-indicator"
    className={cn(
      'top-full z-[1] flex h-1.5 items-end justify-center overflow-hidden',
      'data-[state=visible]:animate-in data-[state=hidden]:animate-out',
      'data-[state=visible]:fade-in data-[state=hidden]:fade-out',
      'motion-reduce:animate-none',
      className,
    )}
    {...props}
  >
    <div className="bg-separator1 relative top-[60%] size-2 rotate-45 rounded-tl-sm" />
  </NavigationMenuPrimitive.Indicator>
));
NavigationMenuIndicator.displayName = 'NavigationMenuIndicator';

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  NavigationMenuViewport,
};
