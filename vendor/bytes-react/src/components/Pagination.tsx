import * as React from 'react';

import { ChevronLeftSmallIcon, ChevronRightSmallIcon } from '../../gen/icons';
import { buttonVariants } from './Button';
import { cn } from '../lib/utils';

export type PaginationProps = React.ComponentPropsWithoutRef<'nav'>;

/**
 * Page navigation for a paged list.
 *
 * Presentational only — it renders links and takes no view of what a page is. Wire `href` or
 * `onClick` yourself, which is what keeps it usable for offset paging, cursor paging, and routed
 * pages alike. `apps/cloud` already has `PaginationControl` and `CursorPaginationControl`, both
 * coupled to a TanStack `Table`; this is the decoupled primitive those could be rebuilt on.
 *
 * Renders a labelled `nav` so assistive technology can find and skip it.
 */
const Pagination = React.forwardRef<HTMLElement, PaginationProps>(
  ({ className, ...props }, ref) => (
    <nav
      ref={ref}
      role="navigation"
      aria-label="pagination"
      data-slot="pagination"
      className={cn('mx-auto flex w-full justify-center', className)}
      {...props}
    />
  ),
);
Pagination.displayName = 'Pagination';

export type PaginationContentProps = React.ComponentPropsWithoutRef<'ul'>;

const PaginationContent = React.forwardRef<HTMLUListElement, PaginationContentProps>(
  ({ className, ...props }, ref) => (
    <ul
      ref={ref}
      data-slot="pagination-content"
      className={cn('flex flex-row items-center gap-1', className)}
      {...props}
    />
  ),
);
PaginationContent.displayName = 'PaginationContent';

export type PaginationItemProps = React.ComponentPropsWithoutRef<'li'>;

const PaginationItem = React.forwardRef<HTMLLIElement, PaginationItemProps>(({ ...props }, ref) => (
  <li ref={ref} data-slot="pagination-item" {...props} />
));
PaginationItem.displayName = 'PaginationItem';

export interface PaginationLinkProps extends React.ComponentPropsWithoutRef<'a'> {
  /** Marks the current page. Sets `aria-current="page"` alongside the accent treatment. */
  isActive?: boolean;
  /** Matches Button's sizing so a page number is square and a labelled control is not. */
  size?: 'icon-sm' | 'sm';
}

/**
 * One page in the list.
 *
 * The current page reuses the accent treatment that marks selection elsewhere in the system —
 * `bgAccentPrimary2` behind `fgAccentPrimary1`, the same pairing Toggle uses when pressed — rather
 * than inventing a third way to say "this one".
 */
const PaginationLink = React.forwardRef<HTMLAnchorElement, PaginationLinkProps>(
  ({ className, isActive = false, size = 'icon-sm', ...props }, ref) => (
    <a
      ref={ref}
      aria-current={isActive ? 'page' : undefined}
      data-slot="pagination-link"
      data-active={isActive || undefined}
      className={cn(
        buttonVariants({ variant: 'ghost', size }),
        // Button sets its text size per size variant, and the icon-* sizes set none because an icon
        // does not need one. Without this a page number falls back to the inherited root size and
        // renders larger than the Previous and Next labels beside it.
        'cursor-pointer text-xs',
        isActive && 'bg-bgAccentPrimary2 text-fgAccentPrimary1 hover:bg-bgAccentPrimary2',
        className,
      )}
      {...props}
    />
  ),
);
PaginationLink.displayName = 'PaginationLink';

export type PaginationPreviousProps = Omit<PaginationLinkProps, 'size'>;

const PaginationPrevious = React.forwardRef<HTMLAnchorElement, PaginationPreviousProps>(
  ({ className, children, ...props }, ref) => (
    <PaginationLink
      ref={ref}
      aria-label="Go to previous page"
      size="sm"
      className={cn('gap-1 pl-2', className)}
      {...props}
    >
      <ChevronLeftSmallIcon aria-hidden className="size-4" />
      {children ?? 'Previous'}
    </PaginationLink>
  ),
);
PaginationPrevious.displayName = 'PaginationPrevious';

export type PaginationNextProps = Omit<PaginationLinkProps, 'size'>;

const PaginationNext = React.forwardRef<HTMLAnchorElement, PaginationNextProps>(
  ({ className, children, ...props }, ref) => (
    <PaginationLink
      ref={ref}
      aria-label="Go to next page"
      size="sm"
      className={cn('gap-1 pr-2', className)}
      {...props}
    >
      {children ?? 'Next'}
      <ChevronRightSmallIcon aria-hidden className="size-4" />
    </PaginationLink>
  ),
);
PaginationNext.displayName = 'PaginationNext';

export type PaginationEllipsisProps = React.ComponentPropsWithoutRef<'span'>;

/**
 * A gap in the page run.
 *
 * Uses a real ellipsis character rather than an icon, and carries visually hidden text so the gap is
 * announced rather than silently skipped.
 */
const PaginationEllipsis = React.forwardRef<HTMLSpanElement, PaginationEllipsisProps>(
  ({ className, ...props }, ref) => (
    <span
      ref={ref}
      data-slot="pagination-ellipsis"
      className={cn('text-fg3 flex size-7 items-center justify-center text-xs', className)}
      {...props}
    >
      <span aria-hidden>…</span>
      <span className="sr-only">More pages</span>
    </span>
  ),
);
PaginationEllipsis.displayName = 'PaginationEllipsis';

export {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
};
