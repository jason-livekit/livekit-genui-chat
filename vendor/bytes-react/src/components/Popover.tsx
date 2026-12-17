'use client';

import * as React from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';

import { cn } from '../lib/utils';

/** @see {@link https://www.radix-ui.com/primitives/docs/components/popover#root} */
const Popover = PopoverPrimitive.Root;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/popover#trigger} */
const PopoverTrigger = PopoverPrimitive.Trigger;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/popover#anchor} */
const PopoverAnchor = PopoverPrimitive.Anchor;

/** @see {@link https://www.radix-ui.com/primitives/docs/components/popover#content} */
const PopoverContent = React.forwardRef<
  React.ComponentRef<typeof PopoverPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content> & {
    /**
     * Renders the content in place instead of portaling to `document.body`. For a trigger that's
     * nested inside a container with its own very high z-index (e.g. a toast), a portaled content
     * would stack against the whole page — including that container — and can end up rendered
     * behind it. Rendering inline keeps the content inside the same stacking context as its
     * trigger, so it stacks above its own container without needing to out-rank the page's other
     * high-z-index UI.
     */
    shouldRenderInline?: boolean;
  }
>(
  (
    {
      className,
      align = 'center',
      sideOffset = 4,
      collisionPadding = 16,
      shouldRenderInline = false,
      ...props
    },
    ref,
  ) => {
    const content = (
      <PopoverPrimitive.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          'border-separator1 bg-bg2 text-fg1 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 dark:border-separator2 z-[9999] rounded border outline-hidden drop-shadow-md',
          className,
        )}
        {...props}
      />
    );
    return shouldRenderInline ? (
      content
    ) : (
      <PopoverPrimitive.Portal>{content}</PopoverPrimitive.Portal>
    );
  },
);
PopoverContent.displayName = PopoverPrimitive.Content.displayName;

export { Popover, PopoverAnchor, PopoverContent, PopoverTrigger };
