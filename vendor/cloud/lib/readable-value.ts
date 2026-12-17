import { timestampDate, type Timestamp } from '@bufbuild/protobuf/wkt';
import libphone, { type CountryCode } from 'libphonenumber-js';

import { AnalyticsUnit_Type } from '@/gen/proto/cloud_analytics_pb';
import type { PhoneNumber } from '@/gen/proto/livekit_phone_number_pb';
import { readableBandwidthAsComponents } from './helpers';
import { durationInMs, timestampToDateTimeLong } from './time-utils';
import { safeBigIntToNumber } from './util';

export type ValueWithUnit = {
  value: string;
  unit?: string;
};

export type ReadableValueFormat = 'full' | 'abbreviated';

export function valueWithUnitToString(valueWithUnit: ValueWithUnit): string {
  return valueWithUnit.value + (valueWithUnit.unit ? ' ' + valueWithUnit.unit : '');
}

type DurationComponents = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

const DAY_IN_MS = durationInMs({ days: 1 });
const HOUR_IN_MS = durationInMs({ hours: 1 });
const MINUTE_IN_MS = durationInMs({ minutes: 1 });
const SECOND_IN_MS = durationInMs({ seconds: 1 });

export function readableDuration(millis: number | bigint): string {
  const duration = getDurationComponents(safeBigIntToNumber(millis));
  if (millis >= DAY_IN_MS) {
    return `${duration.days}d ${duration.hours}h ${duration.minutes}m`;
  } else if (millis >= HOUR_IN_MS) {
    return `${duration.hours}h ${duration.minutes}m`;
  } else if (millis >= MINUTE_IN_MS) {
    return `${duration.minutes}m ${duration.seconds}s`;
  } else if (millis >= SECOND_IN_MS || millis === 0) {
    return `${duration.seconds}s`;
  } else {
    return `${millis}ms`;
  }
}

const intlSecondsFormatter = new Intl.NumberFormat([], {
  style: 'unit',
  unit: 'second',
  unitDisplay: 'short',
});

function getIntlNumberFormatter({ fractionDigits = 0 }: { fractionDigits?: number } = {}) {
  return new Intl.NumberFormat([], {
    style: 'decimal',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/**
 * Scales down large numbers to a more readable format.
 *
 * @example
 *
 * ```ts
 * toValueWithScalar(100) === { value: 100, scalar: '' };
 * toValueWithScalar(10_123) === { value: 10.123, scalar: 'K' };
 * toValueWithScalar(100_500_000) === { value: 100.5, scalar: 'M' };
 * ```
 */
export function toValueWithScalar(num: number): { value: number; scalar: string } {
  if (num < 10_000) {
    return { value: num, scalar: '' };
  }
  const si = [
    { v: 1e18, s: 'E' },
    { v: 1e15, s: 'P' },
    { v: 1e12, s: 'T' },
    { v: 1e9, s: 'B' },
    { v: 1e6, s: 'M' },
    { v: 1e3, s: 'K' },
  ];
  const index = si.findIndex((item) => num >= item.v);
  const siElement = si[index];
  if (siElement) {
    return {
      value: num / siElement.v,
      scalar: siElement.s,
    };
  } else {
    return { value: num, scalar: '' };
  }
}

function readableDurationInSecondsParts(
  durationMs: number,
  format: ReadableValueFormat = 'full',
): ValueWithUnit {
  const seconds = Math.round(durationMs / SECOND_IN_MS);
  const { value, scalar } =
    format === 'abbreviated' ? toValueWithScalar(seconds) : { value: seconds, scalar: '' };
  const parts = intlSecondsFormatter.formatToParts(value);
  let splitIndex = 0;
  parts.forEach((part, index) => {
    if (['fraction', 'decimal', 'integer'].includes(part.type)) {
      splitIndex = index;
    }
  });
  const valueParts = parts.slice(0, splitIndex + 1);
  const unitParts = parts.slice(splitIndex + 1);
  valueParts.push({ type: 'literal', value: scalar });

  return {
    value: valueParts.map((part) => part.value).join(''),
    unit: unitParts
      .map((part) => part.value)
      .join('')
      .trim(),
  };
}

export function readableDurationInMinutesParts(
  durationMs: number,
  format: ReadableValueFormat = 'full',
  options: Intl.NumberFormatOptions = {},
): ValueWithUnit {
  const minutes = Math.ceil(durationMs / MINUTE_IN_MS);
  const { value, scalar } =
    format === 'abbreviated' ? toValueWithScalar(minutes) : { value: minutes, scalar: '' };
  const intlMinuteFormatter = new Intl.NumberFormat([], {
    style: 'unit',
    unit: 'minute',
    unitDisplay: 'short',
    maximumFractionDigits: 1,
    ...options,
  });
  const parts = intlMinuteFormatter.formatToParts(value);
  let splitIndex = 0;
  parts.forEach((part, index) => {
    if (['fraction', 'decimal', 'integer'].includes(part.type)) {
      splitIndex = index;
    }
  });
  const valueParts = parts.slice(0, splitIndex + 1);
  const unitParts = parts.slice(splitIndex + 1);
  valueParts.push({ type: 'literal', value: scalar });

  return {
    value: valueParts.map((part) => part.value).join(''),
    unit: unitParts
      .map((part) => part.value)
      .join('')
      .trim(),
  };
}

export function readableDurationInMinutes(
  durationMs: number,
  format: ReadableValueFormat = 'full',
  options: Intl.NumberFormatOptions = {},
): string {
  const { value, unit } = readableDurationInMinutesParts(durationMs, format, options);
  return `${value} ${unit}`;
}

function getDurationComponents(millis: number): DurationComponents {
  const days = Math.floor(millis / DAY_IN_MS);
  millis -= days * DAY_IN_MS;
  const hours = Math.floor(millis / HOUR_IN_MS);
  millis -= hours * HOUR_IN_MS;
  const minutes = Math.floor(millis / MINUTE_IN_MS);
  millis -= minutes * MINUTE_IN_MS;
  const seconds = Math.floor(millis / SECOND_IN_MS);

  return { days, hours, minutes, seconds };
}

export function readableValueByUnit(
  value: number | bigint,
  unit?: AnalyticsUnit_Type,
  format: ReadableValueFormat = 'full',
): string {
  const { value: _value, unit: _unit } = readableValueByUnitParts(value, unit, format);
  switch (unit) {
    // Space between value and unit, if units present
    case AnalyticsUnit_Type.FramesPerSecond:
    case AnalyticsUnit_Type.Milliseconds:
    case AnalyticsUnit_Type.Seconds:
    case AnalyticsUnit_Type.Bytes:
    case AnalyticsUnit_Type.BitsPerSecond: {
      return valueWithUnitToString({ value: _value, unit: _unit });
    }
    // No space between value and unit
    case AnalyticsUnit_Type.Percent:
    case AnalyticsUnit_Type.Pixels: {
      return `${_value}${_unit}`;
    }
    // No units expected
    case AnalyticsUnit_Type.Quantity:
    case undefined: {
      return _value;
    }
  }
}

export function readableValueByUnitParts(
  value: number | bigint,
  unit: AnalyticsUnit_Type | undefined,
  format: ReadableValueFormat = 'full',
): ValueWithUnit {
  const valueAsNumber = safeBigIntToNumber(value);
  const fractionDigits = valueAsNumber === 0 ? 0 : valueAsNumber < 1 && valueAsNumber > -1 ? 2 : 0;
  const numberFormatter = getIntlNumberFormatter({ fractionDigits });
  const integerFormatter = getIntlNumberFormatter();

  switch (unit) {
    case AnalyticsUnit_Type.Quantity: {
      switch (format) {
        case 'abbreviated': {
          const valueWithScalar = toValueWithScalar(safeBigIntToNumber(value));
          const valueAsStr = numberFormatter.format(valueWithScalar.value);
          return { value: valueAsStr + valueWithScalar.scalar };
        }
        case 'full':
        default: {
          return { value: numberFormatter.format(valueAsNumber) };
        }
      }
    }
    case AnalyticsUnit_Type.Milliseconds:
      return { value: integerFormatter.format(valueAsNumber), unit: 'ms' };
    case AnalyticsUnit_Type.Seconds:
      if (valueAsNumber > 0 && valueAsNumber < 60) {
        return readableDurationInSecondsParts(durationInMs({ seconds: valueAsNumber }), format);
      } else {
        return readableDurationInMinutesParts(durationInMs({ seconds: valueAsNumber }), format);
      }
    case AnalyticsUnit_Type.Percent:
      return {
        value: getIntlNumberFormatter({ fractionDigits: format === 'abbreviated' ? 0 : 1 }).format(
          valueAsNumber * 100,
        ),
        unit: '%',
      };
    case AnalyticsUnit_Type.Bytes:
      return readableBandwidthAsComponents(valueAsNumber);
    case AnalyticsUnit_Type.BitsPerSecond:
      return readableBitrateParts(valueAsNumber);
    case AnalyticsUnit_Type.Pixels:
      return { value: `${valueAsNumber}`, unit: 'px' };
    case AnalyticsUnit_Type.FramesPerSecond:
      return { value: integerFormatter.format(valueAsNumber), unit: 'fps' };
    case undefined:
      return {
        value: getIntlNumberFormatter({
          fractionDigits: 2,
        }).format(valueAsNumber),
      };
  }
}

/**
 * DecimalDivide is a way to get one digit in the tenths decimal place iff it's not zero.
 * (toFixed(1) will ALWAYS place a decimal place even if it is zero.) You could generalize this by
 * adding a third parameter `decimalPlaces` and replacing the 10 below with `Math.pow(10,
 * decimalPlaces)`. In the current implementation, decimalPlaces = 1.
 */
function decimalDivide(numerator: number, denominator: number) {
  return Math.floor((numerator / denominator) * 10) / 10;
}

const readableBitrateParts = (bps: number): ValueWithUnit => {
  if (bps < 1_000) {
    return { value: String(bps), unit: 'bps' };
  } else if (bps < 1_000_000) {
    return { value: String(decimalDivide(bps, 1_000)), unit: 'Kbps' };
  } else if (bps < 1_000_000_000) {
    return { value: String(decimalDivide(bps, 1_000_000)), unit: 'Mbps' };
  } else {
    return { value: String(decimalDivide(bps, 1_000_000_000)), unit: 'Gbps' };
  }
};

/**
 * Formats a timestamp into a human-readable string displaying local time.
 *
 * @remarks
 * Default locale is the browser's language.
 * @example
 *
 * ```ts
 * readableTimestamp(new Date(0)); // '01/01/1970, 00:00'
 * ```
 */
export function readableTimestamp(
  timestamp: Timestamp,
  options: {
    locales?: Intl.LocalesArgument;
    dateStyle?: Intl.DateTimeFormatOptions['dateStyle'];
    timeStyle?: Intl.DateTimeFormatOptions['timeStyle'];
  } = {},
): string {
  return readablePosixTime(timestampDate(timestamp).getTime(), options);
}

export function readablePosixTime(
  timestampMs: number,
  options: {
    locales?: Intl.LocalesArgument;
    dateStyle?: Intl.DateTimeFormatOptions['dateStyle'];
    timeStyle?: Intl.DateTimeFormatOptions['timeStyle'];
  } = {},
) {
  return timestampToDateTimeLong(timestampMs, options);
}

export function readablePhoneNumber(phoneNumber: PhoneNumber): string | undefined {
  return libphone(phoneNumber.e164Format, {
    defaultCountry: phoneNumber.countryCode as CountryCode,
  })?.formatInternational();
}
