// Stands in for next-themes. Bytes and the Cloud charts ask useTheme() which
// theme is showing; here the answer is the data-lk-theme attribute that each
// page sets on <html>, and components re-render when it changes.
import { createElement, Fragment, useSyncExternalStore } from 'react';

const read = () => (document.documentElement.getAttribute('data-lk-theme') === 'light' ? 'light' : 'dark');
function subscribe(onChange) {
  const watch = new MutationObserver(onChange);
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-lk-theme'] });
  return () => watch.disconnect();
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read, () => 'dark');
  return { theme, resolvedTheme: theme, systemTheme: theme, forcedTheme: undefined, themes: ['light', 'dark'], setTheme: () => {} };
}

export function ThemeProvider({ children }) {
  return createElement(Fragment, null, children);
}
