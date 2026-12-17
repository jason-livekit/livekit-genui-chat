/**
 * The formatting options to generate a flexible width date time string.
 *
 * - Use when readability is important.
 * - Use when you don't need a fixed width format.
 *
 * @example
 *
 * ```ts
 * readableTimestamp(ts, { formatOptions: FULL_DATE_TIME_FLEXIBLE_WIDTH_FORMAT });
 * ```
 *
 * @see {@link readableTimestamp}
 * @see {@link Intl.DateTimeFormatOptions}
 */
export const FULL_DATE_TIME_FLEXIBLE_WIDTH_FORMAT = {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  fractionalSecondDigits: 3,
} as const satisfies Intl.DateTimeFormatOptions;

/**
 * The formatting options to generate a fixed width date time string.
 *
 * - Use when you need a fixed width format for example in a table.
 *
 * @example
 *
 * ```ts
 * readableTimestamp(ts, { formatOptions: FULL_DATE_TIME_FLEXIBLE_WIDTH_FORMAT });
 * ```
 *
 * @see {@link readableTimestamp}
 * @see {@link Intl.DateTimeFormatOptions}
 */
export const DATE_TIME_TABLE_CELL_FORMAT = {
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  fractionalSecondDigits: 3,
} as const satisfies Intl.DateTimeFormatOptions;

/**
 * Time-only format (no date) for use in timelines and transcript items.
 *
 * @example
 *
 * ```ts
 * readableTimestamp(ts, { formatOptions: TIME_ONLY_FORMAT });
 * // => "11:34:28"
 * ```
 *
 * @see {@link readableTimestamp}
 * @see {@link Intl.DateTimeFormatOptions}
 */
export const TIME_ONLY_FORMAT = {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
} as const satisfies Intl.DateTimeFormatOptions;

/**
 * Time-only format with milliseconds for use when zoomed in close on timelines.
 *
 * @example
 *
 * ```ts
 * readableTimestamp(ts, { formatOptions: TIME_WITH_MS_FORMAT });
 * // => "11:34:28.123"
 * ```
 *
 * @see {@link readableTimestamp}
 * @see {@link Intl.DateTimeFormatOptions}
 */
export const TIME_WITH_MS_FORMAT = {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  fractionalSecondDigits: 3,
  hourCycle: 'h23',
} as const satisfies Intl.DateTimeFormatOptions;

/**
 * Fixed-width timecode format, e.g. `Aug 25 09:39:34.09`.
 *
 * - Use for dense, monospaced surfaces (tables, log lines, timelines) where columns line up.
 * - Always render it through {@link readableTimecode}, which pins the locale so the output is
 *   identical for every user.
 *
 * @see {@link readableTimecode}
 * @see {@link Intl.DateTimeFormatOptions}
 */
export const TIMECODE_FORMAT = {
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  fractionalSecondDigits: 2,
  hourCycle: 'h23',
} as const satisfies Intl.DateTimeFormatOptions;

/**
 * The locale {@link readableTimecode} formats with, regardless of the user's locale.
 *
 * A timecode is a fixed-shape identifier rather than prose, so it must not shift with the user's
 * locale: `en-US` gives English month abbreviations and Latin digits everywhere.
 */
export const TIMECODE_LOCALE = 'en-US';
