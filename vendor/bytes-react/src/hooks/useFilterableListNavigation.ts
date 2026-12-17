import * as React from 'react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/**
 * Owns active-item state, keyboard navigation, and nested-flyout ("Sub") open/origin state for
 * `FilterableList`'s root. Extracted from `FilterableListRoot` to keep that component's JSX and
 * event wiring readable — see `FilterableList.tsx` for how this is consumed.
 */
export function useFilterableListNavigation({
  variant,
  shouldHideSearch,
  initialActiveItem,
  listboxRef,
  inputRef,
  onRequestClose,
}: {
  variant: 'listbox' | 'menu' | 'list';
  shouldHideSearch: boolean;
  initialActiveItem?: 'first' | 'last';
  listboxRef: React.RefObject<HTMLUListElement | null>;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onRequestClose?: () => void;
}) {
  const isInteractive = variant !== 'list';
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [openSubId, setOpenSubId] = useState<string | null>(null);
  const [openSubOrigin, setOpenSubOrigin] = useState<'keyboard' | 'pointer' | null>(null);
  const subTriggerIdsRef = useRef<Set<string>>(new Set());

  function getOptions(): HTMLElement[] {
    const selector =
      variant === 'menu'
        ? '[role="menuitem"]:not([aria-disabled="true"])'
        : '[role="option"]:not([aria-disabled="true"])';
    return Array.from(listboxRef.current?.querySelectorAll<HTMLElement>(selector) ?? []);
  }

  // Pre-highlight the first or last option on mount when the list was opened via an arrow key.
  // Empty deps array is intentional: this runs once on mount and the prop won't change while
  // the component is mounted (SearchableDropdownMenu unmounts PopoverContent when the popover closes).
  useLayoutEffect(() => {
    if (!initialActiveItem || !isInteractive) return;
    const opts = getOptions();
    if (opts.length === 0) return;
    setActiveItemId(
      initialActiveItem === 'first' ? (opts[0]?.id ?? null) : (opts[opts.length - 1]?.id ?? null),
    );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll the active option into view.
  useLayoutEffect(() => {
    if (!activeItemId) return;
    document.getElementById(activeItemId)?.scrollIntoView({ block: 'nearest' });
  }, [activeItemId]);

  // Keyboard navigation moving the highlight off a Sub's trigger should close that Sub if it's
  // only open because it was hovered — the highlight left, so the flyout shouldn't linger.
  // ArrowRight/ArrowLeft manage openSubId explicitly and don't go through this helper.
  function moveActiveItem(id: string | null) {
    setActiveItemId(id);
    if (openSubId !== null && openSubId !== id) {
      setOpenSubId(null);
    }
  }

  function navigateNext() {
    const opts = getOptions();
    if (opts.length === 0) return;
    const idx = activeItemId ? opts.findIndex((el) => el.id === activeItemId) : -1;
    moveActiveItem(opts[Math.min(idx + 1, opts.length - 1)]?.id ?? null);
  }

  function navigatePrev() {
    const opts = getOptions();
    if (opts.length === 0) return;
    const idx = activeItemId ? opts.findIndex((el) => el.id === activeItemId) : -1;
    if (shouldHideSearch) {
      // No search input to "return" focus to — clamp at the first item, mirroring navigateNext's
      // clamp at the last one, so a pure menu/nested-flyout list never ends up with nothing
      // highlighted.
      moveActiveItem(opts[Math.max(idx - 1, 0)]?.id ?? null);
    } else {
      // Combobox convention: ArrowUp above the first option clears virtual focus, handing control
      // back to the search input for free-text editing.
      moveActiveItem(idx <= 0 ? null : (opts[idx - 1]?.id ?? null));
    }
  }

  function activateFirst() {
    moveActiveItem(getOptions()[0]?.id ?? null);
  }

  function activateLast() {
    const opts = getOptions();
    moveActiveItem(opts[opts.length - 1]?.id ?? null);
  }

  function activateSelected() {
    if (!activeItemId) return;
    document.getElementById(activeItemId)?.click();
  }

  const refocusList = useCallback(() => {
    if (shouldHideSearch) {
      listboxRef.current?.focus();
    } else {
      inputRef.current?.focus();
    }
  }, [shouldHideSearch, listboxRef.current, inputRef.current]);

  const registerSubTrigger = useCallback((qualifiedId: string) => {
    subTriggerIdsRef.current.add(qualifiedId);
  }, []);

  const unregisterSubTrigger = useCallback((qualifiedId: string) => {
    subTriggerIdsRef.current.delete(qualifiedId);
  }, []);

  // Shared by handleInputKeyDown and handleListboxKeyDown (both stay in FilterableList.tsx —
  // every key except Escape behaves identically regardless of which element has focus. Escape is
  // handled separately by each caller since the input additionally needs to clear a pending
  // search query first).
  function handleSharedNavigationKeyDown(event: React.KeyboardEvent) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        event.stopPropagation();
        navigateNext();
        break;
      case 'ArrowUp':
        event.preventDefault();
        event.stopPropagation();
        navigatePrev();
        break;
      case 'ArrowRight':
        if (activeItemId && subTriggerIdsRef.current.has(activeItemId)) {
          event.preventDefault();
          event.stopPropagation();
          setOpenSubId(activeItemId);
          setOpenSubOrigin('keyboard');
        }
        break;
      case 'ArrowLeft':
        if (onRequestClose) {
          event.preventDefault();
          event.stopPropagation();
          onRequestClose();
        }
        break;
      case 'Home':
        event.preventDefault();
        activateFirst();
        break;
      case 'End':
        event.preventDefault();
        activateLast();
        break;
      case 'Enter':
        if (activeItemId) {
          event.preventDefault();
          activateSelected();
        }
        break;
    }
  }

  return {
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
  };
}
