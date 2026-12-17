import { useState } from 'react';

/**
 * Mirrors a nested `FilterableList`'s search query into local state via `onSearchQueryChange`,
 * so a wrapping Radix `PopoverContent`'s `onEscapeKeyDown` can intercept Escape while there's
 * still text to clear. Radix registers its dismiss listener in the capture phase, so it sees
 * Escape before `FilterableList`'s own bubble-phase keydown handler — without this, an
 * Escape meant to clear the query would close the popover instead.
 *
 * Used by `SearchableDropdownMenuContent` and `FilterableList.SubContent`.
 */
export function useInterceptEscapeWhileSearching() {
  const [searchQuery, setSearchQuery] = useState('');

  function onEscapeKeyDown(event: KeyboardEvent) {
    if (searchQuery) event.preventDefault();
  }

  return { searchQuery, setSearchQuery, onEscapeKeyDown };
}
