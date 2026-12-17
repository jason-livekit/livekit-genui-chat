import { create } from '@bufbuild/protobuf';
import { TimestampSchema, type Timestamp } from '@bufbuild/protobuf/wkt';

/** A reduced set of options for {@link Intl.DateTimeFormat} */
export type DateTimeFormatOptions = {
  locales?: Intl.LocalesArgument;
  dateStyle?: Intl.DateTimeFormatOptions['dateStyle'];
  timeStyle?: Intl.DateTimeFormatOptions['timeStyle'];
  timeZone?: string;
};

/** Split timestamp into parts. */
function timeParts(tsInMs: number, timeZone?: string) {
  const date = new Date(tsInMs);
  const parts = new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: timeZone,
  }).formatToParts(date);

  const year = parts.find((part) => part.type === 'year');
  const month = parts.find((part) => part.type === 'month');
  const day = parts.find((part) => part.type === 'day');
  const hour = parts.find((part) => part.type === 'hour');
  const minute = parts.find((part) => part.type === 'minute');
  const second = parts.find((part) => part.type === 'second');

  if (!year || !month || !day || !hour || !minute || !second) {
    throw new Error('Invalid date');
  }
  return { year, month, day, hour, minute, second };
}

/**
 * Converts a timestamp in ms into a format like `2024-04-22T10:00` This is the format that the HTML
 * input[type="datetime-local"] expects.
 *
 * @remarks
 * Because the the result has only a resolution of minutes, we lose accuracy when converting. With
 * the `roundTo` option you can control whether to round up or down to the nearest minute.
 * @example
 *
 * ```ts
 * <input type="datetime-local" value={tsToHtmlInputFormat(Date.now())} />
 * ```
 */
export function tsToHtmlInputFormat(
  ts: number,
  options: {
    roundTo?: Parameters<typeof roundTimestampToNearestMinute>['1'];
    timeZone?: string;
  } = {},
): string {
  let roundedTs = ts;
  if (options.roundTo) {
    roundedTs = roundTimestampToNearestMinute(ts, options.roundTo);
  }
  const { year, month, day, hour, minute } = timeParts(roundedTs, options.timeZone);
  return `${year.value}-${month.value}-${day.value}T${hour.value}:${minute.value}`;
}

/** Round the given timestamp up or down to the nearest minute. */
export function roundTimestampToNearestMinute(
  timestampInMilliseconds: number,
  operation: 'round' | 'floor' | 'ceil' = 'round',
) {
  const msInMin = durationInMs({ minutes: 1 });
  switch (operation) {
    case 'round':
      return Math.round(timestampInMilliseconds / msInMin) * msInMin;
    case 'floor':
      return Math.floor(timestampInMilliseconds / msInMin) * msInMin;
    case 'ceil':
      return Math.ceil(timestampInMilliseconds / msInMin) * msInMin;
  }
}

export function timestampToUtcDateTimeLong(ts: number) {
  return timestampToDateTimeLong(ts, { timeZone: 'UTC' });
}

/** Converts a timestamp in ms into a formate like `Jan 1, 2024, 11:22:33 am` */
export function timestampToDateTimeLong(ts: number, options?: DateTimeFormatOptions) {
  const dateTimeFormat = new Intl.DateTimeFormat(options?.locales ?? [], {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: options?.timeZone,
  });
  return withLowercaseDayPeriod(dateTimeFormat.format(new Date(ts)));
}

/** Converts a timestamp in ms into a formate like `Jan 1, 2024, 11:22:33.000 am` */
export function timestampToDateTimePrecise(ts: number, options?: DateTimeFormatOptions) {
  const dateTimeFormat = new Intl.DateTimeFormat(options?.locales ?? [], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    fractionalSecondDigits: 3,
    timeZone: options?.timeZone,
  });
  return withLowercaseDayPeriod(dateTimeFormat.format(new Date(ts)));
}

/** Converts a timestamp in ms into a formate like `Mar 2025` */
export function timestampToMonthYear(value: number, options?: DateTimeFormatOptions): string {
  return new Date(value).toLocaleString(options?.locales ?? [], {
    month: 'short',
    year: 'numeric',
    timeZone: options?.timeZone,
  });
}

/** Converts a timestamp in ms into a formate like `Mar 26` */
export function timestampToMonthDay(value: number, options?: DateTimeFormatOptions): string {
  return new Date(value).toLocaleString(options?.locales ?? [], {
    month: 'short',
    day: 'numeric',
    timeZone: options?.timeZone,
  });
}

/** Converts a timestamp in ms into a formate like `4:24 pm` */
export function timestampToTimeShort(value: number, options?: DateTimeFormatOptions): string {
  return withLowercaseDayPeriod(
    new Date(value).toLocaleString(options?.locales ?? [], {
      timeStyle: options?.timeStyle ?? 'short',
      timeZone: options?.timeZone,
    }),
  );
}

/**
 * Format a timestamp based on the total range of the time series.
 *
 * @param value - The unix timestamp value to format
 * @param duration - The duration in ms of the time range
 * @param timeZone - An optional override to the current time zone
 */
export function readableTimestampBasedOnDuration(
  value: number,
  duration: number,
  options?: DateTimeFormatOptions,
): string {
  if (duration > durationInMs({ days: 365 })) {
    return timestampToMonthYear(value, options); // "Mar 2025"
  } else if (duration > durationInMs({ hours: 30 })) {
    return timestampToMonthDay(value, options); // "Mar 26"
  } else {
    return timestampToTimeShort(value, options); // "4:24 pm"
  }
}

export function readableTimeRange(
  start: number,
  end: number,
  options?: DateTimeFormatOptions,
): string {
  return `${timestampToDateTimeLong(start, options)} - ${timestampToDateTimeLong(end, options)}`;
}

/** Duration in milliseconds. */
export function durationInMs(
  parts: {
    days?: number;
    hours?: number;
    minutes?: number;
    seconds?: number;
    milliseconds?: number;
    nanoseconds?: bigint;
  } = {},
): number {
  const daysInMs = (parts.days ?? 0) * 24 * 60 * 60 * 1000;
  const hoursInMs = (parts.hours ?? 0) * 60 * 60 * 1000;
  const minutesInMs = (parts.minutes ?? 0) * 60 * 1000;
  const secondsInMs = (parts.seconds ?? 0) * 1000;
  const milliseconds = parts.milliseconds ?? 0;
  const nanoseconds = parts.nanoseconds ?? 0n;
  const nanosecondsInMs = Math.round(Number(nanoseconds / 1_000_000n));

  return daysInMs + hoursInMs + minutesInMs + secondsInMs + milliseconds + nanosecondsInMs;
}

export function durationInNanos(
  parts: {
    days?: number;
    hours?: number;
    minutes?: number;
    seconds?: number;
    milliseconds?: number;
    nanoseconds?: bigint;
  } = {},
): bigint {
  return BigInt(Math.round(durationInMs(parts))) * 1_000_000n + BigInt(parts.nanoseconds ?? 0);
}

export function durationInSeconds(
  parts: Parameters<typeof durationInMs>[0] = {},
  roundToSecond: boolean = true,
): number {
  if (roundToSecond) {
    return Math.round(durationInMs(parts) / 1000);
  } else {
    return durationInMs(parts) / 1000;
  }
}

/** Checks if the given timestamp (ms) is still in the future. */
export function stillNew({ timestampInMs }: { timestampInMs?: number }): boolean {
  return timestampInMs !== undefined && timestampInMs > Date.now();
}

function withLowercaseDayPeriod(value: string) {
  return value.replace(/AM$|PM$/g, (match) => match.toLowerCase());
}

export function timestampFromNanos(nanos: bigint): Timestamp {
  const ts = create(TimestampSchema, {
    seconds: nanos / 1_000_000_000n,
    nanos: Number(nanos % 1_000_000_000n),
  });
  return ts;
}

/** Executes a function, logs how long it took, and returns its result. Supports async functions. */
export async function timed<T>(label: string, fn: () => T | Promise<T>): Promise<T> {
  const t0 = performance.now();
  try {
    return await fn();
  } finally {
    console.log(`[timed] ${label}: ${(performance.now() - t0).toFixed(2)}ms`);
  }
}
