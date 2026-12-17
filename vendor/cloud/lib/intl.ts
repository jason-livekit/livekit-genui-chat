export const DEFAULT_LOCALES = [];

/**
 * Returns the runtime's default locale as a valid BCP 47 language tag.
 *
 * Use this instead of `navigator.language` / `navigator.languages` when an Intl API or
 * `toLocale*` method needs an explicit locale argument: some browser profiles report invalid
 * navigator values — notably Firefox profiles with a corrupted locale pref return
 * `"chrome://global/locale/intl.properties"` — which make those APIs throw a `RangeError`. The
 * runtime default is resolved by the browser itself, is always valid, and matches what the app's
 * argument-less `toLocale*` calls already use.
 */
export function getSafeLocale(): string {
  return Intl.DateTimeFormat().resolvedOptions().locale;
}

export function getTimezone(): string | undefined {
  if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } else {
    return undefined;
  }
}

export function getReadableTimezone(): string {
  const maybeTimezone = getTimezone();
  if (maybeTimezone === undefined) {
    return '-';
  }
  return maybeTimezone.replaceAll(/_/g, ' ');
}
