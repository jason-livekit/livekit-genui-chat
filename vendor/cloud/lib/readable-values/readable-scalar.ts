import type { AnalyticsScalarData } from '@/gen/proto/cloud_analytics_pb';
import { readableNumberAsParts, type NumberFormattingOptions } from './readable-numbers';
import { readableTimestampAsParts, type TimestampFormattingOptions } from './readable-time';

type ScalarFormattingOptions = {
  locales?: Intl.LocalesArgument;
  numberFormatOptions?: Omit<NumberFormattingOptions, 'locales'>;
  timestampFormatOptions?: Omit<TimestampFormattingOptions, 'locales'>;
};

export function readableScalar(
  scalar: AnalyticsScalarData | undefined,
  options: ScalarFormattingOptions = {},
): string {
  return readableScalarAsParts(scalar, options)
    .map((part) => part.value)
    .join('');
}

export function readableScalarAsParts(
  scalar: AnalyticsScalarData | undefined,
  options: ScalarFormattingOptions = {},
): Intl.DateTimeFormatPart[] | Intl.NumberFormatPart[] {
  if (scalar === undefined) {
    return [{ type: 'literal', value: '—' }];
  }
  switch (scalar.scalar.case) {
    case 'boolValue': {
      return scalar.scalar.value
        ? [{ type: 'literal', value: 'true' }]
        : [{ type: 'literal', value: 'false' }];
    }
    case 'floatValue':
    case 'uint64Value': {
      return readableNumberAsParts(scalar.scalar.value, {
        locales: options.locales,
        unit: scalar.unit?.type,
        ...options.numberFormatOptions,
      });
    }
    case 'stringValue': {
      return [{ type: 'literal', value: scalar.scalar.value }];
    }
    case 'timeStamp': {
      return readableTimestampAsParts(scalar.scalar.value, {
        locales: options.locales,
        ...options.timestampFormatOptions,
      });
    }
    case 'custom': {
      switch (scalar.scalar.value.custom.case) {
        case 'fraction': {
          return readableNumberAsParts(scalar.scalar.value.custom.value, {
            locales: options.locales,
            unit: scalar.unit?.type,
            ...options.numberFormatOptions,
          });
        }
        default: {
          console.warn(`Unknown custom scalar type: ${scalar.scalar.value.custom.case}`);
          return [{ type: 'literal', value: '—' }];
        }
      }
    }
    default: {
      return [{ type: 'literal', value: '—' }];
    }
  }
}
