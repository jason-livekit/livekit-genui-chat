import type { PropsWithChildren } from 'react';
import {
  Badge,
  ChevronBottomSolidIcon,
  cn,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@repo/bytes-react';

import { NoContentCell } from './tables/table-cell-renderer/table-cell-renderer/NoContentCell';

export { parseTagString } from './tag-utils';

export function Tags(props: { tags: string[]; maxChars?: number; className?: string }) {
  const maxChars = props.maxChars ?? 20;

  if (props.tags.length === 0) {
    return <NoContentCell />;
  }

  const sorted = [...props.tags].sort((a, b) => a.localeCompare(b));

  let charCount = 0;
  let visibleCount = 0;
  for (const tag of sorted) {
    if (visibleCount > 0 && charCount + tag.length > maxChars) {
      break;
    }
    charCount += tag.length;
    visibleCount++;
  }

  const visibleTags = sorted.slice(0, visibleCount);
  const overflowTags = sorted.slice(visibleCount);
  const hasOverflow = overflowTags.length > 0;

  return (
    <div className={cn('flex items-center gap-1', props.className)}>
      {visibleTags.map((tag) => (
        <Tag key={tag}>{tag}</Tag>
      ))}
      {hasOverflow && (
        <Popover>
          <PopoverTrigger className="group flex">
            <Tag>
              +{overflowTags.length}
              <ChevronBottomSolidIcon className="dropdown-chevron" />
            </Tag>
          </PopoverTrigger>
          <PopoverContent side="top" className="w-64 p-2">
            <div className="flex flex-wrap gap-1">
              {overflowTags.map((tag) => (
                <Tag key={tag}>{tag}</Tag>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

/** A tag is like a badge but the case is preserved and you can select it. */
export function Tag(props: PropsWithChildren) {
  return (
    <Badge
      variant="muted"
      size="medium"
      className="pointer-events-auto truncate text-xs tracking-normal normal-case select-auto"
    >
      {props.children}
    </Badge>
  );
}
