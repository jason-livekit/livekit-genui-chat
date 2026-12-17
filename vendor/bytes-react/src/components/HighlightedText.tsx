'use client';

import * as React from 'react';

export interface HighlightedTextProps {
  /** Substring to highlight. Matching is case-insensitive; every occurrence is highlighted. */
  query: string;
  children: string;
}

/**
 * Highlights every case-insensitive substring match of `query` inside `children`, wrapping each
 * one in a `<mark>`. Renders `children` unchanged when `query` is empty or no match is found.
 * Shared by `Combobox` and `FilterableList` consumers so search-result highlighting stays
 * visually consistent across both patterns.
 */
export function HighlightedText({ query, children }: HighlightedTextProps): React.ReactNode {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) {
    return children;
  }

  const escapedQuery = trimmedQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matches = [...children.matchAll(new RegExp(escapedQuery, 'gi'))];
  if (matches.length === 0) {
    return children;
  }

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  matches.forEach((match, i) => {
    const matchIndex = match.index ?? lastIndex;
    parts.push(children.slice(lastIndex, matchIndex));
    parts.push(
      <mark key={i} className="bg-bgAccentPrimary1 text-fgAccentPrimary1">
        {children.slice(matchIndex, matchIndex + match[0].length)}
      </mark>,
    );
    lastIndex = matchIndex + match[0].length;
  });
  parts.push(children.slice(lastIndex));

  return <>{parts}</>;
}
