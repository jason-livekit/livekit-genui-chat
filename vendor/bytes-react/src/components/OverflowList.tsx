'use client';

import * as React from 'react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

import { ChevronDoubleRightIcon } from '../../gen/icons';
import { cn } from '../lib/utils';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from './DropdownMenu';
import { IconButton } from './IconButton';

// useLayoutEffect logs a warning during SSR; this primitive only has work to
// do once the DOM exists, so fall back to useEffect on the server.
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface OverflowListProps<T> {
  /** Items to lay out horizontally. */
  items: readonly T[];
  /**
   * Render an inline item. The returned element is also rendered into a
   * hidden measurement layer to decide how many items fit in the container.
   */
  renderItem: (item: T, index: number) => ReactNode;
  /**
   * Render the item inside the overflow dropdown. Defaults to
   * {@link renderItem}, which usually only works if `renderItem` already
   * returns something that behaves well inside a menu (e.g. a
   * `<DropdownMenuItem>`). For tab-style toolbars you almost always want to
   * provide this explicitly.
   */
  renderOverflowItem?: (item: T, index: number) => ReactNode;
  /**
   * Render the element that opens the overflow dropdown. Receives the
   * current overflow count so the trigger can show a badge if it wants to.
   * Defaults to a chevron icon button. The element is passed to
   * {@link DropdownMenuTrigger} via `asChild`, so it must forward `ref` and
   * accept arbitrary props (i.e. a real React component, not a fragment).
   */
  renderOverflowTrigger?: (overflowCount: number) => ReactElement;
  /** Stable React key for each item. Defaults to the item index. */
  getItemKey?: (item: T, index: number) => string | number;
  /**
   * Minimum number of items to keep visible inline. Even when the container
   * is narrower than necessary, this many leading items will not collapse
   * into the dropdown. Default `0`.
   */
  minVisible?: number;
  /** Side the overflow dropdown opens to. Default `'bottom'`. */
  overflowSide?: 'top' | 'bottom' | 'left' | 'right';
  /** Horizontal gap between inline items, in pixels. Default `4`. */
  gap?: number;
  /** Extra classes on the outer container. */
  className?: string;
}

/**
 * Lay out children horizontally; when the container can't fit them all,
 * progressively hide overflowed items behind a dropdown trigger. Inspired
 * by the Firefox DevTools toolbar — the `>>` chevron opens a menu with the
 * hidden items, and the menu shrinks back to zero as the container widens.
 *
 * Implementation: every item is also rendered into an off-screen
 * "measurement" layer at its natural width. A `ResizeObserver` on the
 * container (and on the measurer itself, to catch async font / image
 * loads) drives a recompute that decides how many items fit; the rest go
 * into a {@link DropdownMenu} attached to the trigger.
 */
export function OverflowList<T>({
  items,
  renderItem,
  renderOverflowItem,
  renderOverflowTrigger,
  getItemKey,
  minVisible = 0,
  overflowSide = 'bottom',
  gap = 0,
  className,
}: OverflowListProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measurerRef = useRef<HTMLDivElement>(null);
  const itemMeasurerRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const triggerMeasurerRef = useRef<HTMLDivElement>(null);
  const itemWasSelectedRef = useRef(false);
  const [visibleCount, setVisibleCount] = useState<number>(items.length);

  const keyOf = (item: T, index: number) => (getItemKey ? getItemKey(item, index) : index);

  const overflowItemRenderer = renderOverflowItem ?? renderItem;

  const recompute = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const containerWidth = container.clientWidth;
    const itemWidths: number[] = [];
    for (let i = 0; i < items.length; i++) {
      const el = itemMeasurerRefs.current.get(i);
      itemWidths.push(el ? el.offsetWidth : 0);
    }

    // First pass: can we fit every item without the trigger?
    let totalNoTrigger = 0;
    for (let i = 0; i < itemWidths.length; i++) {
      totalNoTrigger += itemWidths[i]!;
      if (i > 0) totalNoTrigger += gap;
    }
    if (totalNoTrigger <= containerWidth) {
      setVisibleCount(items.length);
      return;
    }

    // Need the trigger — reserve its width plus one gap and pack items in.
    const triggerWidth = triggerMeasurerRef.current?.offsetWidth ?? 0;
    const budget = containerWidth - triggerWidth - gap;
    let used = 0;
    let fit = 0;
    for (let i = 0; i < itemWidths.length; i++) {
      const w = itemWidths[i]! + (i > 0 ? gap : 0);
      if (used + w > budget) break;
      used += w;
      fit++;
    }
    setVisibleCount(Math.max(minVisible, Math.min(fit, items.length)));
  }, [items.length, gap, minVisible]);

  // Item widths are keyed by index, so reordering `items` (same length, new
  // order) needs its own recompute — a ResizeObserver alone won't fire for it
  // since the container/measurer's total width doesn't change.
  useIsomorphicLayoutEffect(() => {
    recompute();
  }, [items, recompute]);

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    const measurer = measurerRef.current;
    if (!container) return;

    const ro = new ResizeObserver(() => recompute());
    ro.observe(container);
    if (measurer) ro.observe(measurer);
    return () => ro.disconnect();
  }, [recompute]);

  const visibleItems = items.slice(0, visibleCount);
  const overflowItems = items.slice(visibleCount);
  const overflowCount = overflowItems.length;

  const triggerElement = renderOverflowTrigger ? (
    renderOverflowTrigger(overflowCount)
  ) : (
    <IconButton
      variant="ghost"
      tooltip={false}
      label={
        overflowCount === 0
          ? 'More items'
          : `Show ${overflowCount} more item${overflowCount === 1 ? '' : 's'}`
      }
    >
      <ChevronDoubleRightIcon />
    </IconButton>
  );

  return (
    <div ref={containerRef} className="relative w-full min-w-0 overflow-hidden">
      {/* Off-screen measurement layer. `flex` + `[&>*]:shrink-0` matches the
       *  visible row's layout so the measured widths line up exactly. */}
      <div
        ref={measurerRef}
        aria-hidden
        className="pointer-events-none invisible absolute top-0 left-0 flex items-center [&>*]:shrink-0"
        style={{ gap }}
      >
        {items.map((item, i) => (
          <div
            key={keyOf(item, i)}
            ref={(el) => {
              if (el) itemMeasurerRefs.current.set(i, el);
              else itemMeasurerRefs.current.delete(i);
            }}
          >
            {renderItem(item, i)}
          </div>
        ))}
        <div ref={triggerMeasurerRef}>{triggerElement}</div>
      </div>

      {/* Visible layer. `[&>*]:shrink-0` keeps items at their natural width
       *  so the overflow decision matches what was measured. */}
      <div className={cn('flex items-center [&>*]:shrink-0', className)} style={{ gap }}>
        {visibleItems.map((item, i) => (
          <React.Fragment key={keyOf(item, i)}>{renderItem(item, i)}</React.Fragment>
        ))}
        {overflowCount > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild className="ms-auto">
              {triggerElement}
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side={overflowSide}
              align="end"
              onClick={() => {
                itemWasSelectedRef.current = true;
              }}
              onCloseAutoFocus={(event) => {
                // A selected item may have moved focus itself (e.g. to
                // reflect the newly active item elsewhere in the UI) —
                // don't let the default "return focus to the trigger"
                // behavior fight it. Dismissing without selecting (Escape,
                // outside click) keeps the default.
                if (itemWasSelectedRef.current) event.preventDefault();
                itemWasSelectedRef.current = false;
              }}
            >
              {overflowItems.map((item, i) => (
                <React.Fragment key={keyOf(item, visibleCount + i)}>
                  {overflowItemRenderer(item, visibleCount + i)}
                </React.Fragment>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}
