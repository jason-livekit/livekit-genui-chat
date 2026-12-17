'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';

import { cn } from '../lib/utils';

const itemVariants = cva(
  [
    'group/item relative flex flex-wrap items-center rounded-lg text-sm transition-colors',
    'focus-within:ring-fgAccentPrimary1 focus-within:ring-offset-bg1 focus-within:ring-1 focus-within:ring-offset-2',
    'has-[>a,>button]:hover:bg-bg2',
  ],
  {
    variants: {
      variant: {
        default: 'bg-transparent',
        outline: 'border-separator1 bg-bg1 border',
        muted: 'bg-bg2',
      },
      size: {
        default: 'gap-3 p-3',
        sm: 'gap-2.5 p-2.5',
        xs: 'gap-2 p-2 text-xs',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export const ITEM_VARIANTS: Exclude<
  VariantProps<typeof itemVariants>['variant'],
  null | undefined
>[] = ['default', 'outline', 'muted'] as const;

export const ITEM_SIZES: Exclude<VariantProps<typeof itemVariants>['size'], null | undefined>[] = [
  'default',
  'sm',
  'xs',
] as const;

export interface ItemProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof itemVariants> {
  /** Renders as the child element, so the whole row can be a link or a button. */
  asChild?: boolean;
}

/**
 * A row of content: media, a title and description, and actions.
 *
 * Item is the generic version of the pattern `Attachment` applies to files — reach for Attachment
 * when the row *is* a file or image, and Item for anything else: a settings row, a search result, a
 * member of a list. Use `Table` instead when the rows share columns that should align.
 *
 * Item is presentational. To make the whole row activate, either pass `asChild` and render an
 * anchor or button, or nest one — the hover treatment keys off a direct anchor or button child.
 */
const Item = React.forwardRef<HTMLDivElement, ItemProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot.Root : 'div';

    return (
      <Comp
        ref={ref}
        data-slot="item"
        data-variant={variant ?? 'default'}
        data-size={size ?? 'default'}
        className={cn(itemVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Item.displayName = 'Item';

export type ItemGroupProps = React.HTMLAttributes<HTMLDivElement>;

/** A list of Items. Renders a `list` so assistive technology announces the count. */
const ItemGroup = React.forwardRef<HTMLDivElement, ItemGroupProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      role="list"
      data-slot="item-group"
      className={cn('flex flex-col', className)}
      {...props}
    />
  ),
);
ItemGroup.displayName = 'ItemGroup';

export type ItemSeparatorProps = React.HTMLAttributes<HTMLDivElement>;

/** A hairline between grouped Items. */
const ItemSeparator = React.forwardRef<HTMLDivElement, ItemSeparatorProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      role="presentation"
      aria-hidden
      data-slot="item-separator"
      className={cn('bg-separator1 my-1 h-px w-full shrink-0', className)}
      {...props}
    />
  ),
);
ItemSeparator.displayName = 'ItemSeparator';

const itemMediaVariants = cva(
  [
    'text-fg2 flex shrink-0 items-center justify-center overflow-hidden',
    '[&_svg]:pointer-events-none [&_svg]:size-4 group-data-[size=xs]/item:[&_svg]:size-3',
  ],
  {
    variants: {
      variant: {
        default: 'self-start',
        icon: 'bg-bg3 size-9 self-start rounded-md group-data-[size=xs]/item:size-7',
        image: 'size-9 self-start rounded-md [&_img]:size-full [&_img]:object-cover',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface ItemMediaProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof itemMediaVariants> {}

/** Leading icon, avatar, or thumbnail. */
const ItemMedia = React.forwardRef<HTMLDivElement, ItemMediaProps>(
  ({ className, variant, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="item-media"
      data-variant={variant ?? 'default'}
      className={cn(itemMediaVariants({ variant }), className)}
      {...props}
    />
  ),
);
ItemMedia.displayName = 'ItemMedia';

export type ItemContentProps = React.HTMLAttributes<HTMLDivElement>;

/** Wraps the title and description, taking the remaining width. */
const ItemContent = React.forwardRef<HTMLDivElement, ItemContentProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="item-content"
      className={cn('flex min-w-0 flex-1 flex-col gap-0.5', className)}
      {...props}
    />
  ),
);
ItemContent.displayName = 'ItemContent';

export type ItemTitleProps = React.HTMLAttributes<HTMLDivElement>;

const ItemTitle = React.forwardRef<HTMLDivElement, ItemTitleProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="item-title"
      className={cn('text-fg0 flex items-center gap-2 leading-tight font-medium', className)}
      {...props}
    />
  ),
);
ItemTitle.displayName = 'ItemTitle';

export type ItemDescriptionProps = React.HTMLAttributes<HTMLParagraphElement>;

const ItemDescription = React.forwardRef<HTMLParagraphElement, ItemDescriptionProps>(
  ({ className, ...props }, ref) => (
    <p
      ref={ref}
      data-slot="item-description"
      className={cn(
        'text-fg3 line-clamp-2 text-xs leading-normal',
        'group-data-[size=xs]/item:text-[0.6875rem]',
        className,
      )}
      {...props}
    />
  ),
);
ItemDescription.displayName = 'ItemDescription';

export type ItemActionsProps = React.HTMLAttributes<HTMLDivElement>;

/** Trailing controls. Sits above a full-row link so its own controls stay clickable. */
const ItemActions = React.forwardRef<HTMLDivElement, ItemActionsProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="item-actions"
      className={cn('relative z-10 flex shrink-0 items-center gap-1', className)}
      {...props}
    />
  ),
);
ItemActions.displayName = 'ItemActions';

export type ItemHeaderProps = React.HTMLAttributes<HTMLDivElement>;

/** Optional full-width row above the media and content. */
const ItemHeader = React.forwardRef<HTMLDivElement, ItemHeaderProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="item-header"
      className={cn('flex basis-full items-center justify-between gap-2', className)}
      {...props}
    />
  ),
);
ItemHeader.displayName = 'ItemHeader';

export type ItemFooterProps = React.HTMLAttributes<HTMLDivElement>;

/** Optional full-width row below the media and content. */
const ItemFooter = React.forwardRef<HTMLDivElement, ItemFooterProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="item-footer"
      className={cn('flex basis-full items-center justify-between gap-2', className)}
      {...props}
    />
  ),
);
ItemFooter.displayName = 'ItemFooter';

export {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemHeader,
  ItemMedia,
  ItemSeparator,
  ItemTitle,
};
