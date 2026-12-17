'use client';

import * as React from 'react';
import { useState } from 'react';

import { ChevronBottomSolidIcon } from '../../gen/icons';
import { useInterceptEscapeWhileSearching } from '../hooks/useInterceptEscapeWhileSearching';
import { cn } from '../lib/utils';
import { Button, type ButtonProps } from './Button';
import {
  FilterableList,
  type FilterableListItemProps,
  type FilterableListSubContentProps,
  type FilterableListSubProps,
  type FilterableListSubTriggerProps,
} from './FilterableList';
import { Popover, PopoverContent, PopoverTrigger } from './Popover';

/**
 * Trigger + floating panel pattern built on top of `FilterableList`, composed like
 * `DropdownMenu`: `SearchableDropdownMenu` (root) owns open state, `SearchableDropdownMenuTriggerButton`
 * opens it, `SearchableDropdownMenuContent` renders the search input and list, and
 * `SearchableDropdownMenuItem` / `SearchableDropdownMenuGroup` / `SearchableDropdownMenuGroupHeader` render
 * rows. `FilterableList` itself is an implementation detail — none of its exports need to be
 * imported by consumers of `SearchableDropdownMenu`.
 *
 * @example
 * ```tsx
 * <SearchableDropdownMenu>
 *   <SearchableDropdownMenuTriggerButton>Pick one</SearchableDropdownMenuTriggerButton>
 *   <SearchableDropdownMenuContent items={options} getFilterValue={(o) => o.label} label="Options">
 *     {({ filteredItems, onClose }) =>
 *       filteredItems.map((o) => (
 *         <SearchableDropdownMenuItem key={o.id} itemId={o.id} onClick={() => { select(o); onClose(); }}>
 *           {o.label}
 *         </SearchableDropdownMenuItem>
 *       ))
 *     }
 *   </SearchableDropdownMenuContent>
 * </SearchableDropdownMenu>
 * ```
 */

interface SearchableDropdownMenuContextValue {
  isOpen: boolean;
  handleOpenChange: (open: boolean) => void;
  handleClose: () => void;
  initialActiveItem: 'first' | 'last' | undefined;
  setInitialActiveItem: (item: 'first' | 'last' | undefined) => void;
  setInternalSearchQuery: (query: string) => void;
  onEscapeKeyDown: (event: KeyboardEvent) => void;
}

const SearchableDropdownMenuContext =
  React.createContext<SearchableDropdownMenuContextValue | null>(null);

function useSearchableDropdownMenuCtx() {
  const ctx = React.useContext(SearchableDropdownMenuContext);
  if (!ctx)
    throw new Error(
      'SearchableDropdownMenu compound components must be used inside SearchableDropdownMenu',
    );
  return ctx;
}

interface SearchableDropdownMenuProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** @see {@link https://www.radix-ui.com/primitives/docs/components/popover#root} */
  modal?: boolean;
  children: React.ReactNode;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/popover#root} */
function SearchableDropdownMenu({
  open,
  onOpenChange,
  modal = true,
  children,
}: SearchableDropdownMenuProps) {
  const isControlled = open !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isControlled ? (open ?? false) : internalOpen;
  // Tracks which end of the list to pre-highlight when the popover is opened from the keyboard.
  const [initialActiveItem, setInitialActiveItem] = useState<'first' | 'last' | undefined>(
    undefined,
  );
  const { setSearchQuery: setInternalSearchQuery, onEscapeKeyDown } =
    useInterceptEscapeWhileSearching();

  function handleOpenChange(next: boolean) {
    if (!next) {
      setInitialActiveItem(undefined);
      setInternalSearchQuery('');
    }
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  }

  function handleClose() {
    handleOpenChange(false);
  }

  const ctx: SearchableDropdownMenuContextValue = {
    isOpen,
    handleOpenChange,
    handleClose,
    initialActiveItem,
    setInitialActiveItem,
    setInternalSearchQuery,
    onEscapeKeyDown,
  };

  return (
    <SearchableDropdownMenuContext.Provider value={ctx}>
      <Popover modal={modal} open={isOpen} onOpenChange={handleOpenChange}>
        {children}
      </Popover>
    </SearchableDropdownMenuContext.Provider>
  );
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/popover#trigger} */
const SearchableDropdownMenuTrigger = React.forwardRef<
  React.ComponentRef<typeof PopoverTrigger>,
  React.ComponentPropsWithoutRef<typeof PopoverTrigger>
>(({ onKeyDown, ...props }, ref) => {
  const { isOpen, handleOpenChange, setInitialActiveItem } = useSearchableDropdownMenuCtx();

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      if (!isOpen) {
        setInitialActiveItem(event.key === 'ArrowDown' ? 'first' : 'last');
        handleOpenChange(true);
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!isOpen) setInitialActiveItem('first');
      handleOpenChange(!isOpen);
    }
    onKeyDown?.(event);
  }

  return <PopoverTrigger ref={ref} onKeyDown={handleKeyDown} {...props} />;
});
SearchableDropdownMenuTrigger.displayName = 'SearchableDropdownMenuTrigger';

export interface SearchableDropdownMenuTriggerButtonProps extends Omit<ButtonProps, 'rightIcon'> {
  /**
   * Trailing chevron indicating the trigger opens a dropdown; rotates via the `dropdown-chevron`
   * utility when open. Defaults to `<ChevronBottomSolidIcon className="dropdown-chevron" />`.
   * Pass `false` to suppress it, or any `ReactElement` to override it.
   */
  rightIcon?: false | React.ReactElement;
}

/**
 * A `Button`-based `SearchableDropdownMenuTrigger` — the default way to trigger a
 * `SearchableDropdownMenu`. Defaults `rightIcon` to a chevron that rotates via the
 * `dropdown-chevron` utility when open; pass a custom `rightIcon` to override it, or `false` to
 * suppress it. Reach for the bare `SearchableDropdownMenuTrigger` only when the trigger isn't a
 * `Button` (e.g. composing with some other focusable element).
 *
 * Wraps `children` in a `flex-1` span so the label truncates and the chevron sticks to the far
 * edge whenever the button is wider than its content (e.g. `className="w-full"`) — no need to
 * add `justify-between` yourself.
 */
const SearchableDropdownMenuTriggerButton = React.forwardRef<
  React.ComponentRef<typeof Button>,
  SearchableDropdownMenuTriggerButtonProps
>(({ rightIcon, children, ...props }, ref) => (
  <SearchableDropdownMenuTrigger asChild>
    <Button
      ref={ref}
      rightIcon={
        rightIcon === false
          ? undefined
          : (rightIcon ?? <ChevronBottomSolidIcon className="dropdown-chevron" />)
      }
      {...props}
    >
      <span className="min-w-0 flex-1 truncate text-left">{children}</span>
    </Button>
  </SearchableDropdownMenuTrigger>
));
SearchableDropdownMenuTriggerButton.displayName = 'SearchableDropdownMenuTriggerButton';

interface SearchableDropdownMenuContentProps<TItem> {
  items: TItem[];
  /** Returns the string to match against the search query (case-insensitive substring). */
  getFilterValue: (item: TItem) => string;
  /** Accessible label for the combobox input and listbox/menu. Defaults to `"Options"`. */
  label?: string;
  /**
   * Passed through to `FilterableList`'s `variant`. Defaults to `"listbox"` — set explicitly here
   * rather than relying on `FilterableList`'s own default, since that default is `"list"` (for
   * plain filterable lists) and would silently disable keyboard nav and listbox/menu ARIA for
   * this popover-menu use case. Use `"menu"` when items are navigation links or actions.
   */
  role?: 'listbox' | 'menu';
  /** Hides the search input when item count is below this threshold. */
  minItemsForSearch?: number;
  inputPlaceholder?: string;
  /** className applied to the list's scroll area. Defaults to `"max-h-60"`. */
  listClassName?: string;
  align?: 'start' | 'center' | 'end';
  side?: 'top' | 'right' | 'bottom' | 'left';
  sideOffset?: number;
  collisionPadding?: number;
  /** Additional className on the `PopoverContent` wrapper. */
  className?: string;
  inputClassName?: string;
  onCloseAutoFocus?: (event: Event) => void;
  /**
   * Rendered when filtering leaves no matches. Defaults to `"No results found."`. Pass a
   * function to tailor the message to the query (e.g. `(q) => \`No results for "${q}"\`\`).
   */
  noResultsMessage?: React.ReactNode | ((searchQuery: string) => React.ReactNode);
  /** Render prop for arbitrary footer content. Receives `onClose` so items can dismiss the popover. */
  footer?: (onClose: () => void) => React.ReactNode;
  /**
   * Render prop for the list body. Use `SearchableDropdownMenuItem` (and optionally
   * `SearchableDropdownMenuGroup` / `SearchableDropdownMenuGroupHeader`) to render accessible options.
   */
  children: (state: {
    filteredItems: TItem[];
    onClose: () => void;
    searchQuery: string;
    hasResults: boolean;
  }) => React.ReactNode;
}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/popover#content} */
function SearchableDropdownMenuContent<TItem>({
  items,
  getFilterValue,
  label = 'Options',
  role: variant = 'listbox',
  minItemsForSearch,
  inputPlaceholder,
  listClassName = 'max-h-60',
  align = 'start',
  side,
  sideOffset,
  collisionPadding,
  className,
  inputClassName,
  onCloseAutoFocus,
  noResultsMessage = 'No results found.',
  footer,
  children,
}: SearchableDropdownMenuContentProps<TItem>) {
  const { initialActiveItem, setInternalSearchQuery, onEscapeKeyDown, handleClose } =
    useSearchableDropdownMenuCtx();

  const shouldHideSearch = minItemsForSearch !== undefined && items.length < minItemsForSearch;

  return (
    <PopoverContent
      align={align}
      side={side}
      sideOffset={sideOffset}
      collisionPadding={collisionPadding}
      aria-label={label}
      className={cn('w-[var(--radix-popover-trigger-width)] p-0', className)}
      onCloseAutoFocus={onCloseAutoFocus}
      onClick={(event) => {
        if ((event.target as Element).closest('a[href]')) handleClose();
      }}
      onEscapeKeyDown={onEscapeKeyDown}
    >
      <FilterableList
        items={items}
        getFilterValue={getFilterValue}
        label={label}
        variant={variant}
        isScrollable
        shouldHideSearch={shouldHideSearch}
        shouldAutoFocusInput={!shouldHideSearch}
        inputPlaceholder={inputPlaceholder}
        initialActiveItem={initialActiveItem}
        inputClassName={cn(
          'focus-visible:ring-fgAccentPrimary1 h-auto w-full rounded-b-none border-x-0 border-t-0 border-separator1 bg-transparent shadow-none focus-visible:ring-1 focus-visible:ring-offset-0',
          inputClassName,
        )}
        listClassName={listClassName}
        onSearchQueryChange={setInternalSearchQuery}
        noResultsMessage={noResultsMessage}
      >
        {({ filteredItems, hasResults, searchQuery }) =>
          children({ filteredItems, onClose: handleClose, searchQuery, hasResults })
        }
      </FilterableList>
      {footer && <div className="border-separator1 border-t px-1 py-1">{footer(handleClose)}</div>}
    </PopoverContent>
  );
}

/**
 * A single option/menuitem row. Alias of `FilterableList.Item` — `SearchableDropdownMenu` renders
 * `FilterableList` internally, so the same row primitive applies; it's re-exported under this
 * name so consumers never need to import `FilterableList` themselves.
 */
const SearchableDropdownMenuItem: (props: FilterableListItemProps) => React.ReactNode =
  FilterableList.Item;

/** Groups related items with `role="group"` for screen readers. Alias of `FilterableList.Group`. */
const SearchableDropdownMenuGroup = FilterableList.Group;

/**
 * Presentational label that `aria-labelledby` points to from the wrapping
 * `SearchableDropdownMenuGroup`. Alias of `FilterableList.GroupHeader`.
 */
const SearchableDropdownMenuGroupHeader = FilterableList.GroupHeader;

/**
 * Wraps a `SearchableDropdownMenuSubTrigger` and `SearchableDropdownMenuSubContent` to nest a
 * flyout of items beside this row. Alias of `FilterableList.Sub`.
 */
const SearchableDropdownMenuSub: (props: FilterableListSubProps) => React.ReactNode =
  FilterableList.Sub;

/**
 * Opens the nested flyout on click, hover (after a short delay), or the right-arrow key; renders
 * a trailing chevron automatically. Alias of `FilterableList.SubTrigger`.
 */
const SearchableDropdownMenuSubTrigger: (props: FilterableListSubTriggerProps) => React.ReactNode =
  FilterableList.SubTrigger;

/**
 * The flyout surface, positioned relative to its `SearchableDropdownMenuSubTrigger`. Alias of
 * `FilterableList.SubContent` — takes the same `items`/`getFilterValue`/render-prop shape as
 * `SearchableDropdownMenuContent` itself.
 */
const SearchableDropdownMenuSubContent: <TItem>(
  props: FilterableListSubContentProps<TItem>,
) => React.ReactNode = FilterableList.SubContent;

export {
  SearchableDropdownMenu,
  SearchableDropdownMenuTrigger,
  SearchableDropdownMenuTriggerButton,
  SearchableDropdownMenuContent,
  SearchableDropdownMenuItem,
  SearchableDropdownMenuGroup,
  SearchableDropdownMenuGroupHeader,
  SearchableDropdownMenuSub,
  SearchableDropdownMenuSubTrigger,
  SearchableDropdownMenuSubContent,
};
