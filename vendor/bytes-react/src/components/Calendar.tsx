'use client';

import * as React from 'react';
import { DayButton, DayPicker, getDefaultClassNames } from 'react-day-picker';

import {
  ChevronDownSmallIcon,
  ChevronLeftSmallIcon,
  ChevronRightSmallIcon,
  ChevronTopSmallIcon,
} from '../../gen/icons';
import { buttonVariants } from './Button';
import { cn } from '../lib/utils';

/**
 * DayPicker's props are a discriminated union over `mode`, so this is a type alias rather than an
 * interface — an interface cannot extend a union.
 */
export type CalendarProps = React.ComponentProps<typeof DayPicker>;

/**
 * Re-exported so consumers can type a handler or a matcher without importing react-day-picker
 * themselves. The library is an implementation detail of this wrapper, not part of its contract.
 */
export type { DateRange, Matcher } from 'react-day-picker';

/**
 * A date grid, built on [react-day-picker](https://daypicker.dev).
 *
 * Every selection mode the library supports works here — `single`, `multiple`, and `range` — along
 * with disabled days, min and max bounds, and multiple months side by side. Selection reuses the
 * accent pairing that marks selection across the system rather than a calendar-specific colour.
 *
 * Calendar is the grid on its own. For a field that opens one in a popover, use `DatePicker`.
 *
 * Sizing hangs off a single `--cell-size` custom property, so a denser or roomier calendar is one
 * override rather than a rewrite of the grid.
 */
function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = 'label',
  formatters,
  components,
  ...props
}: CalendarProps) {
  const defaultClassNames = getDefaultClassNames();

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      captionLayout={captionLayout}
      data-slot="calendar"
      className={cn(
        'bg-bg1 text-fg1 group/calendar p-3 [--cell-size:2rem]',
        // Inside a popover or card the surface is already drawn, so don't paint a second one.
        '[[data-slot=popover-content]_&]:bg-transparent [[data-slot=card-content]_&]:bg-transparent',
        className,
      )}
      formatters={{
        formatMonthDropdown: (date) => date.toLocaleString('default', { month: 'short' }),
        ...formatters,
      }}
      classNames={{
        root: cn('w-fit', defaultClassNames.root),
        months: cn('relative flex flex-col gap-4 md:flex-row', defaultClassNames.months),
        month: cn('flex w-full flex-col gap-4', defaultClassNames.month),
        nav: cn(
          'absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1',
          defaultClassNames.nav,
        ),
        button_previous: cn(
          buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
          'size-(--cell-size) p-0 select-none aria-disabled:opacity-50',
          defaultClassNames.button_previous,
        ),
        button_next: cn(
          buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
          'size-(--cell-size) p-0 select-none aria-disabled:opacity-50',
          defaultClassNames.button_next,
        ),
        month_caption: cn(
          'flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)',
          defaultClassNames.month_caption,
        ),
        caption_label: cn(
          'text-fg0 text-sm font-medium select-none',
          // With a dropdown caption this label wraps a chevron, so it has to be a row rather than
          // stacking its select and glyph.
          captionLayout !== 'label' &&
            'flex h-8 items-center gap-1 rounded pr-1 pl-2 [&>svg]:size-3.5 [&>svg]:text-fg3',
          defaultClassNames.caption_label,
        ),
        dropdowns: cn(
          'flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium',
          defaultClassNames.dropdowns,
        ),
        dropdown_root: cn(
          'border-separator2 has-focus:border-fgAccentPrimary1 relative rounded border',
          defaultClassNames.dropdown_root,
        ),
        dropdown: cn('bg-bg1 text-fg1 absolute inset-0 opacity-0', defaultClassNames.dropdown),
        weekdays: cn('flex', defaultClassNames.weekdays),
        weekday: cn(
          'text-fg3 flex-1 rounded text-xs font-normal select-none',
          defaultClassNames.weekday,
        ),
        week: cn('mt-2 flex w-full', defaultClassNames.week),
        week_number_header: cn('w-(--cell-size) select-none', defaultClassNames.week_number_header),
        week_number: cn('text-fg3 text-xs select-none', defaultClassNames.week_number),
        day: cn(
          'group/day relative aspect-square h-full w-full p-0 text-center select-none',
          defaultClassNames.day,
        ),
        today: cn(
          'text-fgAccentPrimary1 font-medium data-[selected=true]:text-fgAccentPrimary1',
          defaultClassNames.today,
        ),
        outside: cn('text-fg4 aria-selected:text-fg4', defaultClassNames.outside),
        disabled: cn('text-fg4 opacity-50', defaultClassNames.disabled),
        hidden: cn('invisible', defaultClassNames.hidden),
        // A selected range is one continuous band, so only its ends are rounded.
        range_start: cn('bg-bgAccentPrimary2 rounded-l', defaultClassNames.range_start),
        range_middle: cn('bg-bgAccentPrimary2 rounded-none', defaultClassNames.range_middle),
        range_end: cn('bg-bgAccentPrimary2 rounded-r', defaultClassNames.range_end),
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation, className: chevronClassName, ...chevronProps }) => {
          // `down` is what a dropdown caption asks for; without it the nav arrow was reused and
          // pointed sideways.
          const Icon =
            orientation === 'left'
              ? ChevronLeftSmallIcon
              : orientation === 'up'
                ? ChevronTopSmallIcon
                : orientation === 'down'
                  ? ChevronDownSmallIcon
                  : ChevronRightSmallIcon;
          return <Icon aria-hidden className={cn('size-4', chevronClassName)} {...chevronProps} />;
        },
        DayButton: CalendarDayButton,
        ...components,
      }}
      {...props}
    />
  );
}
Calendar.displayName = 'Calendar';

export type CalendarDayButtonProps = React.ComponentProps<typeof DayButton>;

/**
 * One day cell.
 *
 * Selection uses `bgAccentPrimary2` behind `fgAccentPrimary1` — the same pairing a pressed Toggle
 * and the current Pagination page use — so "selected" reads identically wherever it appears.
 */
function CalendarDayButton({ className, day, modifiers, ...props }: CalendarDayButtonProps) {
  const ref = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  return (
    <button
      ref={ref}
      type="button"
      data-slot="calendar-day"
      data-day={day.date.toLocaleDateString()}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      className={cn(
        'flex aspect-square size-auto w-full min-w-(--cell-size) flex-col items-center justify-center gap-1 rounded text-sm leading-none font-normal',
        'hover:bg-bg2 transition-colors',
        'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 focus-visible:ring-1 focus-visible:ring-offset-2 focus-visible:outline-hidden',
        'data-[selected-single=true]:bg-bgAccentPrimary2 data-[selected-single=true]:text-fgAccentPrimary1 data-[selected-single=true]:hover:bg-bgAccentPrimary2',
        'data-[range-start=true]:bg-bgAccentPrimary2 data-[range-start=true]:text-fgAccentPrimary1',
        'data-[range-end=true]:bg-bgAccentPrimary2 data-[range-end=true]:text-fgAccentPrimary1',
        'data-[range-middle=true]:bg-bgAccentPrimary2 data-[range-middle=true]:text-fgAccentPrimary1 data-[range-middle=true]:rounded-none',
        className,
      )}
      {...props}
    />
  );
}
CalendarDayButton.displayName = 'CalendarDayButton';

export { Calendar, CalendarDayButton };
