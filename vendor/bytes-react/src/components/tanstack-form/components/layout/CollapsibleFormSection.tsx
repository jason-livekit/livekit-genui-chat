import { useState, type PropsWithChildren, type ReactNode } from 'react';
import {
  ChevronBottomIcon,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@repo/bytes-react';

export function CollapsibleFormSection(
  props: PropsWithChildren<{ label: ReactNode; description?: ReactNode; defaultOpen?: boolean }>,
) {
  const [open, setOpen] = useState(props.defaultOpen ?? false);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="text-fg1 group flex w-full items-center gap-1 text-sm font-semibold">
        <ChevronBottomIcon className="hover:text-fg2 size-3 transition-transform group-data-[state=closed]:-rotate-90 group-data-[state=open]:rotate-0" />
        <span className="text-sm font-semibold">{props.label}</span>
      </CollapsibleTrigger>
      {/* forceMount so inner form fields register up front (avoids a hiccup on
          first expand); grid-rows 0fr→1fr animates with always-mounted content. */}
      <CollapsibleContent
        forceMount
        className="grid transition-[grid-template-rows] duration-200 ease-out data-[state=closed]:grid-rows-[0fr] data-[state=open]:grid-rows-[1fr]"
      >
        {/* The row collapse needs overflow-hidden, and overflow-x can't stay
            visible while overflow-y is hidden — so the indent lives inside the
            clipping box rather than on the grid. That leaves the focus ring of a
            w-full field (3px: ring-1 + ring-offset-2, 4px on Switch) inside the
            clip on both edges instead of shaving it off at the indent. */}
        <div className="overflow-hidden ps-4 pe-1">
          {props.description && (
            <div className="text-fg2 mt-1 text-xs text-pretty">{props.description}</div>
          )}
          <div className="mt-4 flex flex-col gap-4 pb-1">{props.children}</div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
