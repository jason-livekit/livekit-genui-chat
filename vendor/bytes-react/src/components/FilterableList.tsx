'use client';

import * as React from 'react';
import { useId, useMemo, useRef, useState } from 'react';

import { ChevronRightSmallIcon, SearchIcon } from '../../gen/icons';
import { useFilterableListNavigation } from '../hooks/useFilterableListNavigation';
import { useHoverFlyoutTiming } from '../hooks/useHoverFlyoutTiming';
import { useInterceptEscapeWhileSearching } from '../hooks/useInterceptEscapeWhileSearching';
import { cn } from '../lib/utils';
import { Input } from './Input';
import { Popover, PopoverAnchor, PopoverContent } from './Popover';
import { ScrollArea } from './ScrollArea';
import { Spinner } from './Spinner';

/**
 * Filterable list primitive for building searchable lists — from plain filtered lists to
 * accessible combobox/listbox and combobox/menu patterns.
 *
 * `FilterableList` owns filtering state and search-input rendering, and — for the `"listbox"`/
 * `"menu"` variants — keyboard navigation, ARIA wiring, and scroll-into-view for the active
 * option. It exposes the filtered result set to consumers via a render-prop `children` callback,
 * leaving item rendering entirely to the caller.
 *
 * Built upon by components such as `SearchableDropdownMenu` and `SelectWithSearch`.
 *
 * **Variants**:
 * - `"list"` (default) — plain filterable list, no keyboard nav or option/menu ARIA. For rows
 *   with more than one independent action (e.g. a checkbox plus a role `<Select>`) — there's no
 *   single "activate" target, so `Tab` moves real focus into the list instead of a virtual one.
 * - `"listbox"` — `role="listbox"` + `role="option"` items. For value-selection UIs
 *   (e.g. `SelectWithSearch`). IDs and click handlers live on the `<li>`.
 * - `"menu"` — `role="menu"` + `role="menuitem"` items. For navigation/action UIs. IDs live
 *   on the inner `<a>` or `<button>`, making anchor items semantically correct.
 *
 * **Sub-components**:
 * - `FilterableList.Item` — a single option/menuitem row, tied to the virtual-focus model.
 *   Only meaningful for `"listbox"`/`"menu"` — in listbox mode renders a `<div>` inside
 *   `<li role="option">`; in menu mode renders an `<a role="menuitem">` (when `href` is
 *   provided) or `<button role="menuitem">` inside `<li role="none">`. Not supported with
 *   `variant="list"` — render your own row markup as children instead.
 * - `FilterableList.Group` — groups related items with `role="group"` for screen readers.
 *   Purely structural (no virtual-focus coupling), so it works under any variant, including
 *   `"list"` — pair it with your own hand-rolled `<li>` rows there instead of `Item`.
 * - `FilterableList.GroupHeader` — a presentational label that `aria-labelledby` points to
 *   from the wrapping `FilterableList.Group`. Also variant-agnostic.
 * - `FilterableList.Sub` / `FilterableList.SubTrigger` / `FilterableList.SubContent` — a row
 *   that opens a nested `FilterableList` in a flyout beside it, the same composition pattern as
 *   `DropdownMenu`'s `Sub`/`SubTrigger`/`SubContent`.
 *
 * @example
 * ```tsx
 * <FilterableList
 *   items={projects}
 *   getFilterValue={(p) => p.name}
 *   label="Projects"
 * >
 *   {({ filteredItems, hasResults }) => (
 *     <>
 *       {filteredItems.map((p) => (
 *         <FilterableList.Item key={p.id} itemId={p.id} onClick={() => select(p)}>
 *           {p.name}
 *         </FilterableList.Item>
 *       ))}
 *       {!hasResults && <li className="px-3 py-2 text-xs text-fg4">No results</li>}
 *     </>
 *   )}
 * </FilterableList>
 * ```
 *
 * @example Nested items
 * ```tsx
 * <FilterableList.Sub itemId={app.id}>
 *   <FilterableList.SubTrigger>{app.name}</FilterableList.SubTrigger>
 *   <FilterableList.SubContent
 *     items={app.environments}
 *     getFilterValue={(e) => e.name}
 *     label={`${app.name} environments`}
 *   >
 *     {({ filteredItems }) =>
 *       filteredItems.map((env) => (
 *         <FilterableList.Item key={env.id} itemId={env.id} onClick={() => select(env)}>
 *           {env.name}
 *         </FilterableList.Item>
 *       ))
 *     }
 *   </FilterableList.SubContent>
 * </FilterableList.Sub>
 * ```
 */

interface FilterableListContextValue {
  listboxId: string;
  activeItemId: string | null;
  variant: 'listbox' | 'menu' | 'list';
  setActiveItemId: (id: string | null) => void;
  /**
   * Restores DOM focus to the search input (or its `<ul>` when `shouldHideSearch`)
   * after a nested `SubContent` closes.
   **/
  refocusList: () => void;
  /** ID of the currently open `Sub` beneath this list, or `null`. */
  openSubId: string | null;
  setOpenSubId: (id: string | null) => void;
  /**
   * Whether the currently-open `Sub` was opened via keyboard (`ArrowRight`) or pointer
   * (click/hover). Used so `SubContent` only pre-highlights its first item for keyboard opens.
   **/
  openSubOrigin: 'keyboard' | 'pointer' | null;
  setOpenSubOrigin: (origin: 'keyboard' | 'pointer' | null) => void;
  /**
   * Registers/unregisters a `SubTrigger` so `ArrowRight` can tell whether the active item
   * opens a nested list.
   **/
  registerSubTrigger: (qualifiedId: string) => void;
  unregisterSubTrigger: (qualifiedId: string) => void;
}

const FilterableListContext = React.createContext<FilterableListContextValue | null>(null);

function useFilterableListCtx() {
  const ctx = React.useContext(FilterableListContext);
  if (!ctx)
    throw new Error('FilterableList compound components must be used inside FilterableList');
  return ctx;
}

// Only `Item` is tied to the virtual-focus/listbox-menu model — `Group`/`GroupHeader` are purely
// structural (ARIA `role="group"` + `aria-labelledby`) and work fine under `variant="list"` too.
function assertItemSupportsVariant(variant: FilterableListContextValue['variant']) {
  console.assert(
    variant !== 'list',
    'FilterableList.Item is not supported with variant="list" — render your own row markup as children instead.',
  );
}

interface FilterableListProps<TItem> {
  items: TItem[];

  /** Returns the string to match against the search query (case-insensitive substring). */
  getFilterValue: (item: TItem) => string;

  /** Accessible label for the combobox input and listbox — required for screen readers. */
  label: string;

  /** Override the auto-generated ARIA ID prefix for the listbox and its options. */
  id?: string;

  /**
   * ARIA pattern to use for the list.
   * - `"list"` (default) — plain filterable list, no keyboard nav or option/menu ARIA. For rows
   *   with multiple independent actions (no single "activate" target).
   * - `"listbox"` — `role="listbox"` + `role="option"` items. For value-selection UIs.
   * - `"menu"` — `role="menu"` + `role="menuitem"` items. For navigation/action UIs where
   *   `FilterableList.Item` items should be real `<a>` or `<button>` elements.
   */
  variant?: 'listbox' | 'menu' | 'list';

  /**
   * Wraps the list in a Radix `ScrollArea` with a fixed-height scroll region — the right choice
   * for a popover-style `"listbox"`/`"menu"` (pair with `listClassName="max-h-60"` or similar).
   * Defaults to `false`: the `"list"` variant's common cases (the page itself scrolls, or the
   * caller owns its own scroll box) need no `ScrollArea` at all.
   */
  isScrollable?: boolean;

  /** className applied to the `ScrollArea` root when `isScrollable`, or to the `<ul>` itself when not. */
  listClassName?: string;

  /** className applied to the `<ul>` itself — use to switch the layout from a column to a grid. */
  listboxClassName?: string;

  /**
   * Secondary control rendered inside the search row, alongside the search input (e.g. a role
   * filter `<Select>`). Stacks below the input on narrow viewports, sits beside it on wide ones.
   * Omit for the plain single-input layout.
   */
  filterControl?: React.ReactNode;

  /**
   * Pre-highlight an item when the list first mounts — `"first"` activates the first option,
   * `"last"` activates the last. Used by `SearchableDropdownMenu` when the trigger is opened via
   * an arrow-key so keyboard navigation starts at the expected end of the list, and by
   * `FilterableList.SubContent` so a nested list opens with its first item pre-highlighted.
   */
  initialActiveItem?: 'first' | 'last';

  // Search input
  /**
   * When true, omits the search input entirely and makes the listbox focusable via tab stop.
   * Keyboard navigation is handled on the `<ul>` itself. Use when the list is short enough
   * that search adds no value.
   */
  shouldHideSearch?: boolean;
  shouldAutoFocusInput?: boolean;

  /** Ref for the search input — use to imperatively focus it. */
  inputRef?: React.RefObject<HTMLInputElement | null>;

  /** Ref for the listbox/menu `<ul>` to use as a focus target when `shouldHideSearch` is true */
  listboxRef?: React.RefObject<HTMLUListElement | null>;

  inputPlaceholder?: string;

  /**
   * className merged onto the search `Input`. `FilterableList` only sets the padding and font
   * size needed to accommodate its search icon — borders, radius, background, etc. are left to
   * the caller to tailor to whatever container the list is embedded in.
   */
  inputClassName?: string;

  /**
   * True while the item set is still loading for the first time (as opposed to `items` being
   * genuinely empty). Disables the search input and `filterControl`, and shows a centered spinner
   * in place of the list. Leave `items` as `[]` while this is true.
   */
  isPending?: boolean;

  /**
   * Rendered in place of the search row and list when `items` is genuinely empty (`items.length
   * === 0`) and not `isPending` — e.g. "This project has no members yet." Distinct from
   * `noResultsMessage`, which covers the *filtered*-to-empty case (`items` has entries but none
   * match the search/filter). Omit to keep showing the (empty) search UI when `items` is empty.
   */
  emptyState?: React.ReactNode;

  /** Extra HTML attributes spread onto the input — for event handlers (onFocus, onBlur). */
  inputProps?: Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    | 'value'
    | 'onChange'
    | 'onKeyDown'
    | 'type'
    | 'placeholder'
    | 'role'
    | 'className'
    | 'aria-controls'
    | 'aria-autocomplete'
    | 'aria-activedescendant'
    | 'aria-label'
    | 'size'
  >;
  /** Additional keydown handler merged onto the search input (runs after FilterableList's own). */
  onInputKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;

  /** Called whenever the search query changes — use to sync external state (e.g. aria-live). */
  onSearchQueryChange?: (query: string) => void;
  /** Additional className on the search input wrapper (e.g. `"border-b border-separator1"`). */
  className?: string;

  /**
   * Rendered as a styled `role="presentation"` row when filtering leaves no matches.
   * For a different look, wrap the content in your own styled `<div>`.
   * Omit to handle the empty state yourself via the `hasResults` render-prop value
   * (e.g. `SelectWithSearch`'s fallback options, which need more than a static message).
   */
  noResultsMessage?: React.ReactNode | ((searchQuery: string) => React.ReactNode);

  /**
   * Internal — set by `FilterableList.SubContent` on the nested list it renders so `ArrowLeft`
   * and `Escape` can close the flyout and refocus the parent list.
   */
  _onRequestClose?: () => void;

  children: (state: {
    filteredItems: TItem[];
    hasResults: boolean;
    searchQuery: string;
  }) => React.ReactNode;
}

function FilterableListRoot<TItem>({
  items,
  getFilterValue,
  label,
  id,
  variant = 'list',
  isScrollable = false,
  listClassName,
  listboxClassName,
  filterControl,
  initialActiveItem,
  shouldHideSearch = false,
  inputPlaceholder,
  shouldAutoFocusInput,
  onInputKeyDown,
  inputRef,
  listboxRef,
  onSearchQueryChange,
  className,
  inputClassName,
  isPending = false,
  emptyState,
  inputProps,
  noResultsMessage,
  _onRequestClose: onRequestClose,
  children,
}: FilterableListProps<TItem>) {
  const isInteractive = variant !== 'list';
  const shouldShowEmptyState = !isPending && emptyState != null && items.length === 0;
  const rawId = useId();
  const listboxId = id ?? `fl-${rawId.replace(/:/g, '')}`;
  const internalListboxRef = useRef<HTMLUListElement>(null);
  const resolvedListboxRef = listboxRef ?? internalListboxRef;
  const internalInputRef = useRef<HTMLInputElement>(null);
  const resolvedInputRef = inputRef ?? internalInputRef;

  const [searchQuery, setSearchQueryState] = useState('');
  const setSearchQuery = (query: string) => {
    setSearchQueryState(query);
    onSearchQueryChange?.(query);
  };
  const clearSearchQuery = () => setSearchQuery('');

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => getFilterValue(item).toLowerCase().includes(q));
  }, [items, searchQuery, getFilterValue]);
  const hasResults = filteredItems.length > 0;

  const {
    activeItemId,
    setActiveItemId,
    openSubId,
    setOpenSubId,
    openSubOrigin,
    setOpenSubOrigin,
    registerSubTrigger,
    unregisterSubTrigger,
    refocusList,
    activateSelected,
    handleSharedNavigationKeyDown,
  } = useFilterableListNavigation({
    variant,
    shouldHideSearch,
    initialActiveItem,
    listboxRef: resolvedListboxRef,
    inputRef: resolvedInputRef,
    onRequestClose,
  });

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    // Stop single-character keys from triggering Radix typeahead.
    if (event.key.length === 1) event.stopPropagation();
    if (event.key === 'Escape') {
      // Clearing a pending search query takes priority over closing a nested flyout — only
      // once the query is already empty does a second Escape close the flyout (mirroring the
      // behavior at the SearchableDropdownMenu level). Always clear virtual focus regardless
      // of which branch below runs.
      setActiveItemId(null);
      if (searchQuery) {
        event.preventDefault();
        event.stopPropagation();
        clearSearchQuery();
      } else if (onRequestClose) {
        event.preventDefault();
        event.stopPropagation();
        onRequestClose();
      }
    } else if (isInteractive) {
      handleSharedNavigationKeyDown(event);
    }
    onInputKeyDown?.(event);
  }

  function handleListboxKeyDown(event: React.KeyboardEvent<HTMLUListElement>) {
    if (event.key === 'Escape') {
      // Only meaningful for a nested list (SubContent passes onRequestClose). A top-level
      // shouldHideSearch list has nothing to close, so Escape here simply bubbles up.
      if (onRequestClose) {
        event.preventDefault();
        event.stopPropagation();
        onRequestClose();
      }
    } else if (event.key === ' ') {
      if (activeItemId) {
        event.preventDefault();
        activateSelected();
      }
    } else {
      handleSharedNavigationKeyDown(event);
    }
  }

  // Memoized so consumers (FilterableListItem, Sub, SubTrigger) only re-render. Effects
  // like SubTrigger's registration only re-run when a field they read changes, not on every
  // root re-render (e.g., every search keystroke).
  const ctx: FilterableListContextValue = useMemo(
    () => ({
      listboxId,
      activeItemId,
      variant,
      setActiveItemId,
      refocusList,
      openSubId,
      setOpenSubId,
      openSubOrigin,
      setOpenSubOrigin,
      registerSubTrigger,
      unregisterSubTrigger,
    }),
    [
      listboxId,
      activeItemId,
      variant,
      setActiveItemId,
      refocusList,
      openSubId,
      setOpenSubId,
      openSubOrigin,
      setOpenSubOrigin,
      registerSubTrigger,
      unregisterSubTrigger,
    ],
  );

  const listRole: 'listbox' | 'menu' | 'presentation' | undefined = !isInteractive
    ? undefined
    : !hasResults
      ? 'presentation'
      : variant === 'menu'
        ? 'menu'
        : 'listbox';

  const list = isPending ? (
    <div
      role="presentation"
      className={cn('flex items-center justify-center p-12', !isScrollable && listClassName)}
    >
      <Spinner />
    </div>
  ) : shouldShowEmptyState ? (
    <div role="presentation" className={cn('p-12', !isScrollable && listClassName)}>
      {emptyState}
    </div>
  ) : (
    <ul
      ref={resolvedListboxRef}
      role={listRole}
      id={listboxId}
      aria-label={isInteractive && hasResults ? label : undefined}
      aria-activedescendant={
        isInteractive && hasResults && shouldHideSearch ? (activeItemId ?? undefined) : undefined
      }
      tabIndex={isInteractive && hasResults ? (shouldHideSearch ? 0 : -1) : undefined}
      onKeyDown={isInteractive && shouldHideSearch ? handleListboxKeyDown : undefined}
      className={cn('pt-1 pb-2 outline-none', !isScrollable && listClassName, listboxClassName)}
    >
      {!hasResults && noResultsMessage != null && (
        <li role="presentation" className="text-fg4 px-2 py-2 text-center text-xs">
          {typeof noResultsMessage === 'function'
            ? noResultsMessage(searchQuery)
            : noResultsMessage}
        </li>
      )}
      {children({ filteredItems, hasResults, searchQuery })}
    </ul>
  );

  return (
    <FilterableListContext.Provider value={ctx}>
      {!shouldHideSearch && !shouldShowEmptyState && (
        <div className={cn('mb-1 flex flex-col gap-3 sm:flex-row', className)}>
          <div className="relative flex-1">
            <SearchIcon className="text-fg4 pointer-events-none absolute top-1/2 left-2 h-4 w-4 -translate-y-1/2" />
            <Input
              {...inputProps}
              ref={resolvedInputRef}
              type={isInteractive ? 'text' : 'search'}
              role={isInteractive ? 'combobox' : undefined}
              aria-expanded={isInteractive ? true : undefined}
              aria-controls={isInteractive ? listboxId : undefined}
              aria-autocomplete={isInteractive ? 'list' : undefined}
              aria-label={label}
              aria-activedescendant={isInteractive ? (activeItemId ?? undefined) : undefined}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setActiveItemId(null);
                // Prevent a flyout from being left anchored to nothing if its trigger row
                // filters out of view while open.
                setOpenSubId(null);
              }}
              onKeyDown={handleInputKeyDown}
              placeholder={inputPlaceholder ?? 'Search...'}
              autoFocus={shouldAutoFocusInput}
              disabled={isPending}
              className={cn('py-2 pr-2 pl-8 text-xs', inputClassName)}
            />
          </div>
          {filterControl && (
            <div
              aria-disabled={isPending || undefined}
              className={cn(isPending && 'pointer-events-none opacity-50')}
            >
              {filterControl}
            </div>
          )}
        </div>
      )}
      {isScrollable ? <ScrollArea className={listClassName}>{list}</ScrollArea> : list}
    </FilterableListContext.Provider>
  );
}

export interface FilterableListItemProps {
  /** Unique key within this list; combined with the listbox ID to form the ARIA option/menuitem ID. */
  itemId: string;
  /**
   * In `"menu"` variant: renders an `<a role="menuitem">`. Has no effect in `"listbox"` variant
   * where the inner element is always a non-interactive `<div>`.
   */
  href?: string;
  onClick?: (event: React.MouseEvent<HTMLElement>) => void;
  onPointerEnter?: (event: React.PointerEvent<HTMLElement>) => void;
  onPointerLeave?: (event: React.PointerEvent<HTMLElement>) => void;
  /**
   * Whether this item is currently selected. In `"listbox"` variant maps to `aria-selected`.
   * In `"menu"` variant has no ARIA effect (menus have no selection state).
   */
  selected?: boolean;
  disabled?: boolean;
  /** Additional className applied to the inner element. */
  className?: string;
  /**
   * `children` render inside the same element as the row's `hover:`/`data-active` styling, which
   * carries a `group` class and a `data-active="true"` attribute while keyboard navigation has
   * this item highlighted. Use `group-hover:`/`group-data-[active=true]:` variants on nested
   * elements (e.g. an indicator or label) to bump their contrast in those states.
   */
  children: React.ReactNode;
}

function FilterableListItem({
  itemId,
  href,
  onClick,
  onPointerEnter,
  onPointerLeave,
  selected = false,
  disabled = false,
  className,
  children,
}: FilterableListItemProps) {
  const { listboxId, activeItemId, variant, setActiveItemId, refocusList } = useFilterableListCtx();
  assertItemSupportsVariant(variant);
  const qualifiedId = `${listboxId}-${itemId}`;
  const isActive = activeItemId === qualifiedId;
  const isInteractive = variant !== 'list';

  // Moving the pointer over an item hands it the shared "active" highlight, the same one keyboard
  // navigation uses, so only one row is ever highlighted at a time (matching DropdownMenu's feel).
  // Also claims real DOM focus for this item's own list — the tier arrow keys act on always
  // follows the pointer, so hovering a top-level item pulls focus back out of a nested flyout,
  // and hovering into a nested flyout's items pulls focus into it.
  function handlePointerEnter(event: React.PointerEvent<HTMLElement>) {
    onPointerEnter?.(event);
    if (disabled || event.pointerType === 'touch') return;
    setActiveItemId(qualifiedId);
    refocusList();
  }

  const innerCls = cn(
    'group flex w-full items-center px-3 py-1.5 text-left text-xs text-fg1 outline-none',
    // No separate `hover:` class: real CSS `:hover` tracks the literal cursor position, which
    // can drift out of sync with `isActive` (e.g. the mouse sits still while ArrowDown moves the
    // highlight elsewhere). Driving the highlight solely off `isActive` guarantees only one row
    // is ever highlighted, matching DropdownMenu's single shared highlight.
    isInteractive && isActive && 'bg-bg3',
    disabled ? 'cursor-not-allowed opacity-50' : isInteractive && 'cursor-pointer',
    className,
  );

  if (variant === 'menu') {
    return (
      <li role="none" className="px-0">
        {href ? (
          <a
            role="menuitem"
            id={qualifiedId}
            href={href}
            onClick={!disabled ? onClick : undefined}
            onPointerEnter={handlePointerEnter}
            onPointerLeave={onPointerLeave}
            tabIndex={-1}
            aria-disabled={disabled ? 'true' : undefined}
            data-active={isActive ? 'true' : undefined}
            className={innerCls}
          >
            {children}
          </a>
        ) : (
          <button
            type="button"
            role="menuitem"
            id={qualifiedId}
            onClick={onClick}
            onPointerEnter={handlePointerEnter}
            onPointerLeave={onPointerLeave}
            disabled={disabled}
            tabIndex={-1}
            data-active={isActive ? 'true' : undefined}
            className={innerCls}
          >
            {children}
          </button>
        )}
      </li>
    );
  }

  return (
    <li
      role="option"
      id={qualifiedId}
      aria-selected={selected}
      aria-disabled={disabled ? 'true' : undefined}
      className="px-0"
      onClick={!disabled ? onClick : undefined}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <div data-active={isActive ? 'true' : undefined} className={innerCls}>
        {children}
      </div>
    </li>
  );
}

export interface FilterableListGroupProps {
  /** Unique ID for this group; used to build the `aria-labelledby` reference. */
  groupId: string;
  children: React.ReactNode;
}

function FilterableListGroup({ groupId, children }: FilterableListGroupProps) {
  const { listboxId } = useFilterableListCtx();
  return (
    <li role="presentation">
      <ul role="group" aria-labelledby={`${listboxId}-group-${groupId}`}>
        {children}
      </ul>
    </li>
  );
}

export interface FilterableListGroupHeaderProps {
  /** Must match the `groupId` on the wrapping `FilterableList.Group`. */
  groupId: string;
  children: React.ReactNode;
  className?: string;
}

function FilterableListGroupHeader({
  groupId,
  children,
  className,
}: FilterableListGroupHeaderProps) {
  const { listboxId } = useFilterableListCtx();
  return (
    <li
      role="presentation"
      id={`${listboxId}-group-${groupId}`}
      className={cn('text-group-heading px-2 py-1.5', className)}
    >
      {children}
    </li>
  );
}

interface SubContextValue {
  qualifiedId: string;
  isOpen: boolean;
  scheduleOpen: () => void;
  cancelScheduledOpen: () => void;
  scheduleClose: () => void;
  cancelScheduledClose: () => void;
  openNow: () => void;
  /**
   * Called by the nested list on ArrowLeft/Escape to close the flyout and mark the
   * close as keyboard-driven, so SubContent's onCloseAutoFocus knows to restore focus.
   **/
  requestKeyboardClose: () => void;
  /**
   * Reads whether the most recent close was keyboard-driven and resets the flag.
   * Called once by SubContent's onCloseAutoFocus.
   **/
  consumeClosedViaKeyboard: () => boolean;
}

const SubContext = React.createContext<SubContextValue | null>(null);

function useSubCtx(component: string) {
  const ctx = React.useContext(SubContext);
  if (!ctx) throw new Error(`<${component}> must be used inside FilterableList.Sub`);
  return ctx;
}

export interface FilterableListSubProps {
  /**
   * Unique key within the parent list; combined with the parent listbox ID to qualify this
   * Sub's trigger row, the same way `FilterableList.Item`'s `itemId` does.
   **/
  itemId: string;
  /**
   * A `FilterableList.SubTrigger` and a `FilterableList.SubContent`.
   **/
  children: React.ReactNode;
}

function FilterableListSub({ itemId, children }: FilterableListSubProps) {
  const parentCtx = useFilterableListCtx();
  const qualifiedId = `${parentCtx.listboxId}-${itemId}`;
  const isOpen = parentCtx.openSubId === qualifiedId;
  const timing = useHoverFlyoutTiming({
    isOpen,
    qualifiedId,
    setOpenSubId: parentCtx.setOpenSubId,
    setOpenSubOrigin: parentCtx.setOpenSubOrigin,
    setActiveItemId: parentCtx.setActiveItemId,
  });

  const subCtx: SubContextValue = {
    qualifiedId,
    isOpen,
    ...timing,
  };

  return (
    <SubContext.Provider value={subCtx}>
      <Popover
        open={isOpen}
        onOpenChange={(next) => parentCtx.setOpenSubId(next ? qualifiedId : null)}
      >
        {children}
      </Popover>
    </SubContext.Provider>
  );
}

export interface FilterableListSubTriggerProps {
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

function FilterableListSubTrigger({
  disabled = false,
  className,
  children,
}: FilterableListSubTriggerProps) {
  const parentCtx = useFilterableListCtx();
  const subCtx = useSubCtx('FilterableList.SubTrigger');
  const { qualifiedId, isOpen } = subCtx;
  const isActive = parentCtx.activeItemId === qualifiedId;
  const isInteractive = parentCtx.variant !== 'list';

  React.useEffect(() => {
    if (!disabled) parentCtx.registerSubTrigger(qualifiedId);
    return () => parentCtx.unregisterSubTrigger(qualifiedId);
  }, [disabled, qualifiedId, parentCtx]);

  function handlePointerEnter(event: React.PointerEvent) {
    if (disabled || event.pointerType === 'touch') return;
    parentCtx.setActiveItemId(qualifiedId);
    parentCtx.refocusList();
    subCtx.scheduleOpen();
  }

  function handlePointerLeave(event: React.PointerEvent) {
    if (disabled || event.pointerType === 'touch') return;
    if (isOpen) subCtx.scheduleClose();
    else subCtx.cancelScheduledOpen();
  }

  function handleClick() {
    if (disabled) return;
    parentCtx.setActiveItemId(qualifiedId);
    parentCtx.refocusList();
    subCtx.openNow();
  }

  const innerCls = cn(
    'group flex w-full items-center px-3 py-1.5 text-left text-xs text-fg1 outline-none',
    // See FilterableListItem's innerCls for why there's no separate `hover:` class.
    isInteractive && isActive && 'bg-bg3',
    disabled ? 'cursor-not-allowed opacity-50' : isInteractive && 'cursor-pointer',
    className,
  );

  const rowContent = (
    <>
      {children}
      <ChevronRightSmallIcon className="ml-auto h-4 w-4" />
    </>
  );

  const rowNode =
    parentCtx.variant === 'menu' ? (
      <li role="none" className="px-0">
        <button
          type="button"
          role="menuitem"
          id={qualifiedId}
          disabled={disabled}
          tabIndex={-1}
          aria-disabled={disabled ? 'true' : undefined}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          data-active={isActive ? 'true' : undefined}
          data-state={isOpen ? 'open' : 'closed'}
          className={innerCls}
          onClick={handleClick}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
        >
          {rowContent}
        </button>
      </li>
    ) : (
      <li
        role="option"
        id={qualifiedId}
        aria-disabled={disabled ? 'true' : undefined}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        data-state={isOpen ? 'open' : 'closed'}
        className="px-0"
        onClick={handleClick}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
      >
        <div data-active={isActive ? 'true' : undefined} className={innerCls}>
          {rowContent}
        </div>
      </li>
    );

  return <PopoverAnchor asChild>{rowNode}</PopoverAnchor>;
}

export interface FilterableListSubContentProps<TItem> extends Pick<
  FilterableListProps<TItem>,
  | 'items'
  | 'getFilterValue'
  | 'label'
  | 'listClassName'
  | 'noResultsMessage'
  | 'shouldHideSearch'
  | 'children'
> {
  /**
   * Which side of the trigger row the flyout opens on. Defaults to `"right"`, matching
   * `DropdownMenuSubContent`'s flyout convention.
   **/
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  className?: string;
}

function FilterableListSubContent<TItem>({
  items,
  getFilterValue,
  label,
  listClassName = 'max-h-60',
  noResultsMessage,
  shouldHideSearch = true,
  side = 'right',
  align = 'start',
  className,
  children,
}: FilterableListSubContentProps<TItem>) {
  const parentCtx = useFilterableListCtx();
  const subCtx = useSubCtx('FilterableList.SubContent');
  const nestedInputRef = useRef<HTMLInputElement>(null);
  const nestedListboxRef = useRef<HTMLUListElement>(null);
  const { setSearchQuery: setNestedSearchQuery, onEscapeKeyDown } =
    useInterceptEscapeWhileSearching();

  return (
    <PopoverContent
      side={side}
      align={align}
      aria-label={label}
      className={cn('w-56 p-0', className)}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        // Only steal focus into the flyout for a keyboard-driven open (ArrowRight). A
        // pointer-driven open (click or hover) leaves real focus on the parent list, so arrow
        // keys keep navigating its siblings until the user explicitly arrows in or hovers an
        // item inside this flyout (FilterableListItem's own onPointerEnter claims focus then).
        if (parentCtx.openSubOrigin === 'keyboard') {
          (nestedInputRef.current ?? nestedListboxRef.current)?.focus();
        }
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        if (subCtx.consumeClosedViaKeyboard()) {
          parentCtx.refocusList();
        }
      }}
      onEscapeKeyDown={onEscapeKeyDown}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') subCtx.cancelScheduledClose();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'touch') subCtx.scheduleClose();
      }}
    >
      <FilterableList
        items={items}
        getFilterValue={getFilterValue}
        label={label}
        variant={parentCtx.variant}
        shouldHideSearch={shouldHideSearch}
        shouldAutoFocusInput={!shouldHideSearch}
        initialActiveItem={parentCtx.openSubOrigin === 'keyboard' ? 'first' : undefined}
        inputRef={nestedInputRef}
        listboxRef={nestedListboxRef}
        listClassName={listClassName}
        noResultsMessage={noResultsMessage}
        _onRequestClose={subCtx.requestKeyboardClose}
        onSearchQueryChange={setNestedSearchQuery}
      >
        {children}
      </FilterableList>
    </PopoverContent>
  );
}

FilterableListRoot.Item = FilterableListItem;
FilterableListRoot.Group = FilterableListGroup;
FilterableListRoot.GroupHeader = FilterableListGroupHeader;
FilterableListRoot.Sub = FilterableListSub;
FilterableListRoot.SubTrigger = FilterableListSubTrigger;
FilterableListRoot.SubContent = FilterableListSubContent;

export const FilterableList = FilterableListRoot;
