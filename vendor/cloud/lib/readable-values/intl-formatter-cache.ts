/**
 * Memoizes an Intl formatter constructor by its arguments. Constructing an
 * Intl formatter is expensive (~0.1ms plus GC churn), and some callers format
 * per list row or per pointer event. The app uses a small fixed set of format
 * options, so instances are cached by their stringified arguments.
 */
export function memoizeIntlFormatter<Options, Formatter>(
  construct: (locales: Intl.LocalesArgument, options: Options) => Formatter,
): (locales: Intl.LocalesArgument, options: Options) => Formatter {
  const cache = new Map<string, Formatter>();
  return (locales, options) => {
    const key = JSON.stringify([locales ?? null, options ?? null]);
    let formatter = cache.get(key);
    if (formatter === undefined) {
      formatter = construct(locales, options);
      cache.set(key, formatter);
    }
    return formatter;
  };
}
