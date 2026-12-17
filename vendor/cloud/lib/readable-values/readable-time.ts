import { timestampDate, timestampMs, type Timestamp } from '@bufbuild/protobuf/wkt';

import dayjs from '@/lib/lk-dayjs';
import { durationInMs } from '../time-utils';
import {
  TIMECODE_FORMAT,
  TIMECODE_LOCALE,
} from './custom-implementations/readable-time-custom-formats';
import { memoizeIntlFormatter } from './intl-formatter-cache';

export interface TimestampFormattingOptions {
  locales?: Intl.LocalesArgument;
  formatOptions?: Intl.DateTimeFormatOptions;
  relativeTime?: boolean;
}

/**
 * Accepted timestamp formats:
 *
 * - Timestamp (protobuf Timestamp)
 * - Number (timestamp in milliseconds)
 * - Bigint (timestamp in nanoseconds)
 */
export type FormattableTimestamp = Timestamp | number | bigint;

export function readableTimestamp(
  timestamp: FormattableTimestamp,
  options: TimestampFormattingOptions = {},
): string {
  return readableTimestampAsParts(timestamp, options)
    .map((part) => part.value)
    .join('');
}

const cachedDateTimeFormat = memoizeIntlFormatter(
  (locales, formatOptions: Intl.DateTimeFormatOptions | undefined) =>
    new Intl.DateTimeFormat(locales ?? [], { ...formatOptions }),
);

export function readableTimestampAsParts(
  timestamp: FormattableTimestamp,
  options: TimestampFormattingOptions = {},
): Intl.DateTimeFormatPart[] {
  const timestampInMs = normalizeTimestampMs(timestamp);
  const { locales, formatOptions, relativeTime } = options;
  if (relativeTime === true) {
    return [{ type: 'literal', value: dayjs(timestampInMs).fromNow() }];
  }

  return cachedDateTimeFormat(locales, formatOptions).formatToParts(timestampInMs);
}

/**
 * Splits a timestamp into the three segments of a timecode, e.g. `Aug 25`, `09:39:34`, `.09`.
 *
 * Callers that render to the DOM use this to de-emphasize the date and the fractional second, so
 * the eye lands on the time of day — the part that actually differs between two nearby rows. Use
 * {@link readableTimecode} when you need the flat string.
 */
const cachedTimecodeFormat = memoizeIntlFormatter((locales, timeZone: string | undefined) => {
  return new Intl.DateTimeFormat(locales, { ...TIMECODE_FORMAT, timeZone });
});

export function readableTimecodeParts(
  timestamp: FormattableTimestamp,
  options: { timeZone?: string } = {},
): { date: string; time: string; fractionalSecond: string } {
  const parts = cachedTimecodeFormat(TIMECODE_LOCALE, options.timeZone).formatToParts(
    normalizeTimestampMs(timestamp),
  );

  const partValue = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  return {
    date: `${partValue('month')} ${partValue('day')}`,
    time: `${partValue('hour')}:${partValue('minute')}:${partValue('second')}`,
    fractionalSecond: `.${partValue('fractionalSecond')}`,
  };
}

/**
 * Formats a timestamp as a fixed-width timecode, e.g. `Aug 25 09:39:34.09`.
 *
 * The result is locale-independent: month abbreviations are always English, the clock is always
 * 24-hour, and every field is zero-padded, so the string keeps the same shape and width for every
 * user. Use it on dense monospaced surfaces — tables, log lines, timelines — where columns need to
 * line up. For anything the reader parses as prose, use {@link readableTimestamp} instead so it
 * follows their locale.
 *
 * @example
 *
 * ```ts
 * readableTimecode(ts); // => "Aug 25 09:39:34.09"
 * readableTimecode(ts, { timeZone: 'UTC' }); // => "Aug 25 07:39:34.09"
 * ```
 */
export function readableTimecode(
  timestamp: FormattableTimestamp,
  options: { timeZone?: string } = {},
): string {
  const { date, time, fractionalSecond } = readableTimecodeParts(timestamp, options);
  return `${date} ${time}${fractionalSecond}`;
}

/** Normalizes `FormattableTimestamp` to a number in milliseconds. */
export function normalizeTimestampMs(timestamp: FormattableTimestamp): number {
  switch (typeof timestamp) {
    case 'object':
      return timestampMs(timestamp);
    case 'number':
      return timestamp;
    case 'bigint':
      // Convert nanoseconds to milliseconds
      return Number(timestamp / 1_000_000n);
    default:
      throw new Error('Invalid timestamp');
  }
}

const EPOCH_MIN_MS = Date.UTC(2000, 0, 1);
const EPOCH_MAX_MS = Date.UTC(2100, 0, 1);

/** Words that make a key name an instant: `ts`, `start_time`, `timestampMs`, `timeUnixNano`. */
const TIME_WORDS = new Set(['ts', 'time', 'timestamp', 'datetime', 'date', 'epoch', 'unix']);

/**
 * Whether the key names an instant, read word by word across `.`, `_`, `-` and camelCase. A
 * trailing `at` counts too (`created_at`, `updatedAt`), but not one inside a word (`status`).
 */
function isTimeLikeKey(key: string): boolean {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/);
  return words.some((word) => TIME_WORDS.has(word)) || words.at(-1) === 'at';
}

/**
 * Nanoseconds, microseconds, milliseconds and seconds. Each unit's 2000–2100 band is disjoint from
 * the others', so the magnitude alone says which unit a value is in.
 */
const EPOCH_MS_PER_UNIT = [1e-6, 1e-3, 1, 1e3];

/**
 * The epoch milliseconds a raw number stands for, when it is a timestamp: its key names an instant,
 * and it falls inside 2000–2100 in nanoseconds, microseconds, milliseconds or seconds. Magnitude
 * alone is not enough, since IDs, byte counts and counters sit in those ranges too; array items,
 * keyed by index, never read as one.
 */
export function epochTimestampMs(value: number, key?: string | number): number | undefined {
  if (typeof key !== 'string' || !isTimeLikeKey(key) || !Number.isFinite(value)) return undefined;
  return EPOCH_MS_PER_UNIT.map((msPerUnit) => value * msPerUnit).find(
    (ms) => ms >= EPOCH_MIN_MS && ms < EPOCH_MAX_MS,
  );
}

export function getFormattingOptionsBasedOnTimeRange(
  startTs: FormattableTimestamp,
  endTs: FormattableTimestamp,
  /** The timezone to use for formatting the time range. */
  timezone?: Intl.DateTimeFormatOptions['timeZone'],
): Intl.DateTimeFormatOptions {
  const start = normalizeTimestampMs(startTs);
  const end = normalizeTimestampMs(endTs);
  const durationMs = end - start;

  // Compare in the target timezone so the "which date parts to show" logic is correct.
  // Without this, a same-day UTC range can span two days in the local timezone,
  // causing year/month/day to appear when they shouldn't.
  const localStart = timezone ? dayjs.utc(start) : dayjs(start);
  const localEnd = timezone ? dayjs.utc(end) : dayjs(end);

  const formattingOptions: Intl.DateTimeFormatOptions = {
    timeZone: timezone,
  };

  // Year: show if different years
  if (!localStart.isSame(localEnd, 'year')) {
    formattingOptions.year = 'numeric';
  }

  // Month: show if different months or different years
  if (!localStart.isSame(localEnd, 'month')) {
    formattingOptions.month = 'short';
  }

  // Day: show if different days, months, or years
  if (!localStart.isSame(localEnd, 'day')) {
    formattingOptions.month = formattingOptions.month || 'short';
    formattingOptions.day = 'numeric';
  }

  // Time components based on duration
  if (durationMs < durationInMs({ minutes: 1 })) {
    // Very short duration: show seconds
    formattingOptions.hour = 'numeric';
    formattingOptions.minute = 'numeric';
    formattingOptions.second = 'numeric';
  } else if (durationMs < durationInMs({ days: 7 })) {
    // Longer duration: show hours only
    formattingOptions.hour = 'numeric';
    formattingOptions.minute = 'numeric';
  }
  return formattingOptions;
}

export function readableTimeRange(
  startTimestamp: FormattableTimestamp,
  endTimestamp: FormattableTimestamp,
  options: TimestampFormattingOptions = {},
): string {
  return readableTimeRangeAsParts(startTimestamp, endTimestamp, options)
    .map((part) => part.value)
    .join('');
}

export function readableTimeRangeAsParts(
  startTimestamp: FormattableTimestamp,
  endTimestamp: FormattableTimestamp,
  options: TimestampFormattingOptions = {},
): Intl.DateTimeFormatPart[] {
  const start = normalizeTimestampMs(startTimestamp);
  const end = normalizeTimestampMs(endTimestamp);

  return cachedDateTimeFormat(options.locales, options.formatOptions).formatRangeToParts(
    start,
    end,
  );
}

/**
 * Formats a duration in seconds with a fixed two-decimal precision, e.g. `1.4` → `'1.40s'`.
 *
 * Use for short latency-style durations (TTFT, TTFB, end-to-end latency) where sub-second
 * precision matters. `readableNumber` with `AnalyticsUnit_Type.Seconds` rounds to whole
 * seconds, so it can't express these.
 */
export function readableSeconds(seconds: number): string {
  return `${seconds.toFixed(2)}s`;
}

/**
 * Formats a duration as a fixed-shape clock reading: `0:07`, `12:03`, `1:05:03`, `220:32:07`.
 *
 * For a duration *column*, where the reading's whole value is comparing one row against the next.
 * The spelled-out form `readableDurationSpelledOut` returns ("2d 3h 5m 3s", "45s") varies in both digit count
 * and unit letters, so a column of it aligns on nothing; a clock reading puts the colons — and so
 * the magnitudes — on the same vertical line in a monospace face, and end-aligning the column
 * makes the longest duration the widest cell.
 *
 * The hour is the largest bucket and simply accumulates: a two-day session reads `49:05:03`, not
 * `2d 1:05:03`. That keeps the column down to one shape, so comparing two rows never means holding
 * two different units in your head. Minutes and seconds are always two digits so the shape holds;
 * the hour segment appears only once the duration reaches an hour. A negative duration (only
 * reachable from clock skew between a recorded start and end) keeps its sign rather than
 * formatting garbage.
 *
 * Pair it with the spelled-out reading: this shape is scannable but leaves the units implicit, and
 * a large hour count is where a reader wants days spelled back out for them. In a table that is
 * `DurationWithDetailPopup`, which puts the spelled-out form on hover.
 *
 * Deliberately not `Intl.DurationFormat`, whose `digital` style is the same clock: it is absent
 * from the repo's Node (so the unit tests and any server render would throw) and from our `lib`
 * target, it takes a duration record rather than total milliseconds, and it wraps hours into days
 * at 24 — neither it nor CLDR's `hms` pattern has an accumulating-hours form. Intl stays the right
 * tool for the *prose* readings (`readableDurationFromMilliseconds`, `readableNumber`), where the
 * units are spelled out and the locale should have its say.
 */
export function readableDurationAsTimecode(millis: number): string {
  const sign = millis < 0 ? '-' : '';
  const magnitude = Math.abs(millis);
  const hours = Math.floor(magnitude / durationInMs({ hours: 1 }));
  const minutes = Math.floor(magnitude / durationInMs({ minutes: 1 })) % 60;
  const seconds = Math.floor(magnitude / durationInMs({ seconds: 1 })) % 60;

  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0
    ? `${sign}${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${sign}${minutes}:${pad(seconds)}`;
}

/**
 * Formats a duration with every unit spelled out, down to seconds: `2d 3h 40m 7s`, `40m 7s`, `7s`,
 * `616ms`.
 *
 * The counterpart to `readableDurationAsTimecode`, and the reading its docstring points at: the
 * clock shape is scannable down a column but leaves its units implicit and accumulates hours, so a
 * two-day session reads `49:05:03`. This is where the days come back and the units are named.
 *
 * Unlike `readableDuration` in `lib/readable-value.ts`, seconds are never dropped. That one is a
 * glanceable summary, where `3h 40m` is the useful precision; this is the exact reading behind a
 * duration — shown beside the same value in milliseconds and seconds — so truncating it would make
 * the three rows disagree.
 *
 * Zero components are kept once a larger unit is present (`3h 0m 0s`), because skipping them mid-
 * chain reads as a different magnitude: `2d 5m 3s` invites being read as two days and five minutes
 * when the hours were merely zero. Under a second the reading switches to milliseconds, since `0s`
 * would be actively wrong. A negative duration (reachable only from clock skew between a recorded
 * start and end) keeps its sign rather than formatting garbage.
 */
export function readableDurationSpelledOut(millis: number): string {
  const sign = millis < 0 ? '-' : '';
  const magnitude = Math.abs(millis);

  if (magnitude < durationInMs({ seconds: 1 })) {
    return `${sign}${magnitude}ms`;
  }

  const days = Math.floor(magnitude / durationInMs({ days: 1 }));
  const hours = Math.floor(magnitude / durationInMs({ hours: 1 })) % 24;
  const minutes = Math.floor(magnitude / durationInMs({ minutes: 1 })) % 60;
  const seconds = Math.floor(magnitude / durationInMs({ seconds: 1 })) % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (parts.length > 0 || hours > 0) parts.push(`${hours}h`);
  if (parts.length > 0 || minutes > 0) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);

  return sign + parts.join(' ');
}

/**
 * A span at one coarse unit — `2.5 hr`, `36 min`, `1 day` — for a label that says how long a
 * window covers rather than an exact duration.
 *
 * Neither of the other duration readings fits: `readableDurationFromMilliseconds` never converts
 * past minutes, and a window can span days; `readableDurationSpelledOut` gives every component
 * (`2d 5h 0m 0s`), which is precision a window label does not want.
 */
export function readableCoarseSpan(millis: number): string {
  const units = [
    { ms: durationInMs({ days: 1 }), singular: 'day', plural: 'days' },
    { ms: durationInMs({ hours: 1 }), singular: 'hr', plural: 'hr' },
    { ms: durationInMs({ minutes: 1 }), singular: 'min', plural: 'min' },
  ];
  for (const unit of units) {
    if (millis < unit.ms) continue;
    const value = Math.round((millis / unit.ms) * 10) / 10;
    return `${value} ${value === 1 ? unit.singular : unit.plural}`;
  }
  return `${Math.round(millis / durationInMs({ seconds: 1 }))} sec`;
}

/**
 * Month and year of a UTC-anchored timestamp, e.g. `October 2026`, for billing periods and
 * other values the backend stores as the first instant of a month.
 */
export function readableUtcMonth(timestamp: Timestamp): string {
  return timestampDate(timestamp).toLocaleDateString([], {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
