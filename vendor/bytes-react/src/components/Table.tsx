import * as React from 'react';

import { cn } from '../lib/utils';

/**
 * Composable HTML table primitives — the foundation layer for all tables in this monorepo.
 *
 * Exports: `Table`, `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`,
 * `TableCell`, `TableCaption`. Each wraps its native HTML element with consistent Tailwind
 * styling and a forwarded ref; all accept an optional `className` and spread remaining props.
 *
 * In the `cloud` app, prefer `DataTable` for flat/server-paginated lists or `SectionTable`
 * for hierarchical data — they compose these primitives with TanStack Table state. Use
 * these primitives directly only when building a new mid-level table component.
 *
 * Cell borders use `::after` pseudo-elements instead of `border-collapse` to avoid a 1 px
 * rendering shift on the last row when collapsible table rows toggle open/closed.
 */
const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
  ({ className, ...props }, ref) => (
    <div className="relative w-full">
      <table
        ref={ref}
        className={cn(
          'text-fg2 w-full caption-bottom rounded text-sm border-separate border-spacing-0',
          className,
        )}
        {...props}
      />
    </div>
  ),
);
Table.displayName = 'Table';

const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead ref={ref} className={cn('bg-bg2 text-fg3 text-sm font-semibold', className)} {...props} />
));
TableHeader.displayName = 'TableHeader';

const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody ref={ref} className={cn('[&_tr:last-child_td]:after:hidden', className)} {...props} />
));
TableBody.displayName = 'TableBody';

const TableFooter = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tfoot ref={ref} className={cn('bg-bg2', className)} {...props} />
));
TableFooter.displayName = 'TableFooter';

const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    <tr
      ref={ref}
      className={cn('transition-colors data-[state=selected]:bg-bg2', className)}
      {...props}
    />
  ),
);
TableRow.displayName = 'TableRow';

// We use pseudo-elements for borders to avoid a 1px border-collapse shift on the last row of CollapsibleTables when toggling. Unfortunately we can't place them on `tr`s due to a WebKit rendering decision; instead, we apply them to the cells.
const cellBorder =
  "relative after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-10 after:h-px after:bg-separator1 after:content-['']";

const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <th
    ref={ref}
    className={cn(
      cellBorder,
      'text-fg3 text-xxs h-7 px-4 text-left align-middle text-mono-caps font-semibold [&:has([role=checkbox])]:pr-0 *:[[role=checkbox]]:translate-y-[2px]',
      className,
    )}
    {...props}
  />
));
TableHead.displayName = 'TableHead';

const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn(
      cellBorder,
      'px-4 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0 *:[[role=checkbox]]:translate-y-[2px]',
      className,
    )}
    {...props}
  />
));
TableCell.displayName = 'TableCell';

const TableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
  <caption ref={ref} className={cn('text-fg4 mt-4 text-sm', className)} {...props} />
));
TableCaption.displayName = 'TableCaption';

export { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow };
