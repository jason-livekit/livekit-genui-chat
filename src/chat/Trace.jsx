/*
 * Trace: a list of steps, after shadcn's Trace (ui.shadcn.com/docs/components/base/trace),
 * drawn with Bytes tokens. Same parts and the same status values:
 *   (none) done · "running" shimmers · "pending" dimmed · "error" in the serious colour.
 * A TraceLine is just a row; wrap it in TraceCollapsibleTrigger to make it open.
 */
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@bytes/src/components/Collapsible';
import { ChevronRightSmallIcon } from '@bytes/gen/icons';
import { cn } from '@bytes/src/lib/utils';

export function Trace({ className, ...props }) {
  return <div className={cn('flex min-w-0 flex-col text-sm', className)} {...props} />;
}

export function TraceLine({ status, className, children }) {
  return (
    <span
      data-status={status ?? 'done'}
      className={cn(
        'group/line text-fg3 flex min-w-0 items-center gap-2 leading-6',
        status === 'pending' && 'text-fg4',
        status === 'error' && 'text-fgSerious1',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function TraceIcon({ className, children }) {
  return <span aria-hidden="true" className={cn('text-fg4 flex size-4 shrink-0 items-center justify-center [&>svg]:size-4', className)}>{children}</span>;
}

export function TraceTitle({ className, children }) {
  return <span className={cn('lk-trace-title min-w-0 truncate', className)}>{children}</span>;
}

export function TraceDescription({ className, children }) {
  return <span className={cn('text-fg4 shrink-0 tabular-nums', className)}>{children}</span>;
}

export const TraceCollapsible = Collapsible;

// The row's chevron turns when it opens, like the Claude app's step summaries.
export function TraceCollapsibleTrigger({ className, children, ...props }) {
  return (
    <CollapsibleTrigger
      className={cn('group/trigger hover:[&_[data-status]]:text-fg1 flex max-w-full min-w-0 cursor-pointer items-center gap-0.5 rounded text-left outline-none focus-visible:ring-1 focus-visible:ring-fgAccentPrimary1', className)}
      {...props}
    >
      {children}
      <ChevronRightSmallIcon aria-hidden="true" className="text-fg4 size-4 shrink-0 transition-transform group-data-[state=open]/trigger:rotate-90" />
    </CollapsibleTrigger>
  );
}

export function TraceCollapsibleContent({ className, ...props }) {
  return <CollapsibleContent className={cn('min-w-0', className)} {...props} />;
}
