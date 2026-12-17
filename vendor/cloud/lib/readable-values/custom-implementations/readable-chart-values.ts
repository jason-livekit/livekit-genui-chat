import dayjs from '@/lib/lk-dayjs';
import { durationInMs } from '@/lib/time-utils';
import { normalizeTimestampMs, type FormattableTimestamp } from '../readable-time';

/**
 * Return the formatting options for the time axis of a chart.
 *
 * The formatting options are based on the duration of the time range.
 */
export function getChartTimeAxisFormattingOptions(
  startTs: FormattableTimestamp,
  endTs: FormattableTimestamp,
  /** The timezone to use for formatting the time range. */
  timezone?: Intl.DateTimeFormatOptions['timeZone'],
): Intl.DateTimeFormatOptions {
  const start = normalizeTimestampMs(startTs);
  const end = normalizeTimestampMs(endTs);
  const durationMs = Math.abs(end - start);

  let formattingOptions: Intl.DateTimeFormatOptions = {
    timeZone: timezone,
  };

  if (durationMs > durationInMs({ days: 365 * 2 })) {
    formattingOptions = {
      ...formattingOptions,
      year: 'numeric',
    };
  } else if (durationMs > durationInMs({ days: 365 })) {
    formattingOptions = {
      ...formattingOptions,
      day: 'numeric',
      month: 'short',
    };
    const localStart = timezone ? dayjs.utc(start + 1) : dayjs(start + 1);
    const localEnd = timezone ? dayjs.utc(end - 1) : dayjs(end - 1);
    if (localStart.isSame(localEnd, 'year') === false) {
      // If the start and end are in different years, show the year.
      formattingOptions.year = 'numeric';
    }
  } else if (durationMs > durationInMs({ days: 5 })) {
    formattingOptions = {
      ...formattingOptions,
      day: 'numeric',
      month: 'short',
    };
  } else if (durationMs > durationInMs({ days: 2 })) {
    formattingOptions = {
      ...formattingOptions,
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: 'numeric',
    };
  } else if (durationMs > durationInMs({ minutes: 5 })) {
    formattingOptions = {
      ...formattingOptions,
      timeStyle: 'short',
    };
  } else {
    formattingOptions = {
      ...formattingOptions,
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    };
  }

  return formattingOptions;
}
