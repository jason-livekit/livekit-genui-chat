import {
  AnalyticsUnit_Type,
  type AnalyticsScalarData_Custom_Fraction,
} from '@/gen/proto/cloud_analytics_pb';
import { DEFAULT_LOCALES } from '../intl';
import { memoizeIntlFormatter } from './intl-formatter-cache';
import { cleanupByteFraction, cleanupFractionUnits } from './readable-fractions';

export interface NumberFormattingOptions {
  locales?: Intl.LocalesArgument;
  unit?: AnalyticsUnit_Type | undefined;
  // unit?: AnalyticsUnit_Type;
  // notation?: Extract<Intl.NumberFormatOptions['notation'], 'standard' | 'compact'>;
  // unitDisplay?: Intl.NumberFormatOptions['unitDisplay'];
  /**
   * A restricted version of the Intl.NumberFormatOptions interface.
   *
   * @see {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat | Intl.NumberFormat()}
   */
  formatOptions?: RestrictedNumberFormattingOptions;
}

interface RestrictedNumberFormattingOptions extends Intl.NumberFormatOptions {
  notation?: Intl.NumberFormatOptions['notation'];
  /** @see {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#unitdisplay | Intl.NumberFormatOptions['unitDisplay']} */
  unitDisplay?: Intl.NumberFormatOptions['unitDisplay'];
  unit?: Intl.NumberFormatOptions['unit'];
}

type NumberFormattingOptionsInternal = Required<
  Pick<NumberFormattingOptions, 'locales' | 'formatOptions'>
> &
  Omit<NumberFormattingOptions, 'locales' | 'formatOptions'>;

export type FormattableNumber = number | bigint | AnalyticsScalarData_Custom_Fraction;

/**
 * Turn a number into a string for display to end users with support for various units and
 * formatting options.
 *
 * @example Basic usage (compact notation by default)
 *
 * ```ts
 * readableNumber(1_000); // => '1K'
 * readableNumber(100_500_000); // => '100.5M'
 * readableNumber(1_234_567_890); // => '1.2B'
 * ```
 *
 * @example Standard notation
 *
 * ```ts
 * readableNumber(1_000, { formatOptions: { notation: 'standard' } }); // => '1,000'
 * ```
 *
 * @example Time units
 *
 * ```ts
 * readableNumber(1000, { unit: AnalyticsUnit_Type.Milliseconds }); // => '1,000ms'
 * readableNumber(45, { unit: AnalyticsUnit_Type.Seconds }); // => '45s'
 * readableNumber(120, { unit: AnalyticsUnit_Type.Seconds }); // => '2m' (auto-converts to minutes)
 * ```
 *
 * @example Percentage and data units
 *
 * ```ts
 * readableNumber(0.75, { unit: AnalyticsUnit_Type.Percent }); // => '75%'
 * readableNumber(1e6, { unit: AnalyticsUnit_Type.Bytes }); // => '1MB'
 * readableNumber(1.5e9, { unit: AnalyticsUnit_Type.BitsPerSecond }); // => '1.5Gbps'
 * ```
 *
 * @example Media units
 *
 * ```ts
 * readableNumber(60, { unit: AnalyticsUnit_Type.FramesPerSecond }); // => '60fps'
 * readableNumber(1920, { unit: AnalyticsUnit_Type.Pixels }); // => '1920px'
 * ```
 *
 * @example Fractions
 *
 * ```ts
 * const fraction = { count: 10n, total: 100n };
 * readableNumber(fraction); // => '10/100'
 * readableNumber(fraction, { unit: AnalyticsUnit_Type.Bytes }); // => '10/100B'
 *
 * const largeFraction = { count: BigInt(1e6), total: BigInt(4e9) };
 * readableNumber(largeFraction, { unit: AnalyticsUnit_Type.Bytes }); // => '1MB/4GB'
 * ```
 *
 * @example Unit display options
 *
 * ```ts
 * readableNumber(120, {
 *   unit: AnalyticsUnit_Type.Seconds,
 *   formatOptions: { unitDisplay: 'narrow' },
 * }); // => '2m'
 *
 * readableNumber(120, {
 *   unit: AnalyticsUnit_Type.Seconds,
 *   formatOptions: { unitDisplay: 'short' },
 * }); // => '2 min'
 *
 * readableNumber(120, {
 *   unit: AnalyticsUnit_Type.Seconds,
 *   formatOptions: { unitDisplay: 'long' },
 * }); // => '2 minutes'
 * ```
 */
export function readableNumber(
  number: FormattableNumber,
  options: NumberFormattingOptions = {},
): string {
  return readableNumberAsParts(number, options)
    .map((part) => part.value)
    .join('');
}

/**
 * A millisecond reading with its unit, e.g. `1,234 ms`.
 *
 * The `Milliseconds`-unit call with short display is spelled at every latency surface in
 * the app (session metrics, the simulation panels' tiles and turn table); one wrapper so
 * they cannot drift on rounding or unit display. Signed values keep their leading minus,
 * which is load-bearing for floor-transfer readings where the sign is the reading.
 */
export function readableMilliseconds(value: number): string {
  return readableNumber(value, {
    unit: AnalyticsUnit_Type.Milliseconds,
    formatOptions: { unitDisplay: 'short' },
  });
}

/**
 * A duration wired in milliseconds, read the way Seconds-unit tables read: exact milliseconds
 * under one second (where latency readings live), seconds with at most one decimal under one
 * minute, and the Seconds formatting (whole minutes) beyond. For ops that must keep
 * Milliseconds on the wire — their charts read the same values raw — while their tables read
 * durations.
 */
export function readableDurationFromMilliseconds(value: number): string {
  if (value > -1_000 && value < 1_000) {
    return readableMilliseconds(value);
  }
  const seconds = value / 1_000;
  if (seconds > -60 && seconds < 60) {
    return readableNumber(seconds, {
      formatOptions: {
        notation: 'standard',
        style: 'unit',
        unit: 'second',
        unitDisplay: 'short',
        maximumFractionDigits: 1,
      },
    });
  }
  return readableNumber(seconds, {
    unit: AnalyticsUnit_Type.Seconds,
    formatOptions: { unitDisplay: 'short' },
  });
}

/**
 * The full, non-abbreviated form of a number — standard notation with digit
 * grouping — for use as a `title`/tooltip alongside an abbreviated display
 * value (e.g. show "6M" with `title="6,000,000"`).
 */
export function readableNumberFull(number: number | bigint): string {
  return readableNumber(number, {
    locales: ['en-US'],
    formatOptions: { notation: 'standard' },
  });
}

/**
 * Formats a number to be human-readable and consumed by end users as parts.
 *
 * Returns the same formatted output as {@link readableNumber} but as an array of
 * `Intl.NumberFormatPart` objects instead of a concatenated string. Useful when you want to display
 * different parts of the number with different styles.
 *
 * @example Basic usage
 *
 * ```ts
 * readableNumberAsParts(1000);
 * // => [{ type: 'integer', value: '1' }, { type: 'compact', value: 'K' }]
 *
 * readableNumberAsParts(1e6, { unit: AnalyticsUnit_Type.Bytes });
 * // => [
 * //   { type: 'integer', value: '1' },
 * //   { type: 'compact', value: 'M' },
 * //   { type: 'unit', value: 'B' }
 * // ]
 * ```
 *
 * @see {@link readableNumber} for comprehensive examples of usage with different units and formatting options.
 */
export function readableNumberAsParts(
  number: FormattableNumber,
  options: NumberFormattingOptions = {},
): Intl.NumberFormatPart[] {
  const locales = options.locales || DEFAULT_LOCALES;
  const unit = options.unit;
  const formatOptions = {
    notation: 'compact',
    unitDisplay: 'short',
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
    ...options.formatOptions,
  } satisfies NumberFormattingOptionsInternal['formatOptions'];

  // Perprocess number based on its unit.
  const preProcessedNumber = ((fraction_number) => {
    switch (options.unit) {
      case AnalyticsUnit_Type.Percent: {
        return numberToPercent(fraction_number);
      }
      default: {
        return fraction_number;
      }
    }
  })(number);

  if (typeof preProcessedNumber === 'number' || typeof preProcessedNumber === 'bigint') {
    return _readableNumberAsParts(preProcessedNumber, { locales, unit, formatOptions });
  } else {
    const countParts = _readableNumberAsParts(preProcessedNumber.count, {
      locales,
      unit: preProcessedNumber.count === 0n ? AnalyticsUnit_Type.Quantity : unit,
      formatOptions,
    });
    const totalParts = _readableNumberAsParts(preProcessedNumber.total, {
      locales,
      unit: preProcessedNumber.total === 0n ? AnalyticsUnit_Type.Quantity : unit,
      formatOptions,
    });
    // Handle fractions
    const fractionParts = [
      ...countParts,
      { type: 'unknown', value: '/' } satisfies Intl.NumberFormatPart,
      ...totalParts,
    ];

    if (unit === AnalyticsUnit_Type.Percent) {
      const cleanedUpParts = cleanupFractionUnits(fractionParts, 'percentSign');
      return cleanedUpParts;
    } else if (unit === AnalyticsUnit_Type.Bytes) {
      const cleanedUpParts = cleanupByteFraction(fractionParts);
      return cleanedUpParts;
    } else {
      const cleanedUpParts = cleanupFractionUnits(fractionParts, 'unit');
      return cleanedUpParts;
    }
  }
}

/** @see Supported {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/supportedValuesOf#supported_unit_identifiers | units} */
export function _readableNumberAsParts(
  number: number | bigint,
  options: NumberFormattingOptionsInternal,
): Intl.NumberFormatPart[] {
  const formatOptions = options.formatOptions;
  const unitDisplay = formatOptions.unitDisplay || 'short';

  const valueAsParts = ((unitType, value) => {
    switch (unitType) {
      case AnalyticsUnit_Type.Percent: {
        const percentValue = typeof value === 'bigint' ? Number(value) / 100 : value;
        return _formatNumber(percentValue, {
          ...options,
          formatOptions: {
            ...options.formatOptions,
            style: 'percent',
            notation: 'standard',
            minimumFractionDigits: 0,
            maximumFractionDigits: 1,
          },
        });
      }
      case AnalyticsUnit_Type.Milliseconds:
        return _formatNumber(value, {
          ...options,
          formatOptions: {
            ...options.formatOptions,
            notation: 'standard',
            style: 'unit',
            unit: 'millisecond',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
          },
        });
      case AnalyticsUnit_Type.Seconds: {
        if (value < 60 && value > -60) {
          return _formatNumber(value, {
            ...options,
            formatOptions: {
              ...options.formatOptions,
              notation: 'standard',
              style: 'unit',
              unit: 'second',
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            },
          });
        } else {
          const minutes = numberToMinutes(value);
          return _formatNumber(minutes, {
            ...options,
            formatOptions: {
              ...options.formatOptions,
              notation: 'standard',
              style: 'unit',
              unit: 'minute',
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            },
          });
        }
      }
      case AnalyticsUnit_Type.FramesPerSecond: {
        return _formatNumber(value, {
          ...options,
          formatOptions: {
            ...options.formatOptions,
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
            useGrouping: false,
            notation: 'standard',
          },
        });
      }
      case AnalyticsUnit_Type.Pixels: {
        return _formatNumber(value, {
          ...options,
          formatOptions: {
            ...options.formatOptions,
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
            useGrouping: false,
            notation: 'standard',
          },
        });
      }
      case AnalyticsUnit_Type.BitsPerSecond: {
        const parts = _formatNumber(value, {
          ...options,
          locales: 'en-US',
          formatOptions: {
            ...options.formatOptions,
            notation: 'compact',
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
            useGrouping: false,
          },
        });
        return unitBillionToGiga(parts);
      }
      case AnalyticsUnit_Type.Bytes: {
        const parts = _formatNumber(value, {
          ...options,
          locales: 'en-US', // Because we rely on the en-US locale for formatting Billion (B) to Giga (G).
          formatOptions: {
            ...options.formatOptions,
            unitDisplay:
              value < 1e3 && value > -1e3
                ? options.formatOptions.unitDisplay || 'narrow'
                : 'narrow', // We want GB not Gbytes.
            notation: 'compact',
            style: 'unit',
            unit: 'byte',
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
            useGrouping: false,
          },
        });
        return unitBillionToGiga(parts);
      }
      case AnalyticsUnit_Type.Quantity: {
        const parts = _formatNumber(value, {
          ...options,
          formatOptions: {
            ...options.formatOptions,
            minimumFractionDigits: 0,
            maximumFractionDigits: 1,
          },
        });
        return parts;
      }
      case undefined:
        return _formatNumber(value, {
          ...options,
          formatOptions: {
            ...options.formatOptions,
          },
        });
    }
  })(options.unit, number);

  const unitAsParts: Intl.NumberFormatPart[] = ((unitType) => {
    const parts: Intl.NumberFormatPart[] = [];
    switch (unitType) {
      case AnalyticsUnit_Type.FramesPerSecond: {
        parts.push({ type: 'unit', value: 'fps' });
        return parts;
      }
      case AnalyticsUnit_Type.Pixels: {
        parts.push({ type: 'unit', value: 'px' });
        return parts;
      }
      case AnalyticsUnit_Type.BitsPerSecond: {
        if (unitDisplay !== 'narrow') {
          parts.push({ type: 'literal', value: ' ' });
        }
        parts.push({ type: 'unit', value: 'bps' });
        return parts;
      }
      // These units are handled by native Intl.NumberFormat.
      case AnalyticsUnit_Type.Milliseconds:
      case AnalyticsUnit_Type.Seconds:
      case AnalyticsUnit_Type.Percent:
      case AnalyticsUnit_Type.Bytes:
      case AnalyticsUnit_Type.Quantity:
      default:
        return parts;
    }
  })(options.unit);

  const valueAndUnitParts = [...valueAsParts, ...unitAsParts];
  const finalParts =
    unitDisplay !== 'narrow' ? addSpaceBeforeCompactSymbol(valueAndUnitParts) : valueAndUnitParts;
  return finalParts;
}

const cachedNumberFormat = memoizeIntlFormatter(
  (locales, formatOptions: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locales, formatOptions),
);

export function _formatNumber(
  number: FormattableNumber,
  options: NumberFormattingOptionsInternal,
): Intl.NumberFormatPart[] {
  const formatter = cachedNumberFormat(options.locales, options.formatOptions);

  if (typeof number === 'number' || typeof number === 'bigint') {
    return formatter.formatToParts(number);
  } else {
    // Handle fraction parts separately.
    const countParts = formatter.formatToParts(number.count);
    const totalParts = formatter.formatToParts(number.total);
    const fractionParts = [
      ...countParts,
      { type: 'unknown', value: '/' } satisfies Intl.NumberFormatPart,
      ...totalParts,
    ];
    return fractionParts;
  }
}

function numberToMinutes(number: FormattableNumber): FormattableNumber {
  if (typeof number === 'number' || typeof number === 'bigint') {
    const minutes = Math.round(Number(number) / 60);
    return minutes;
  } else {
    const countAsMinutes = Math.round(Number(number.count) / 60);
    const totalAsMinutes = Math.round(Number(number.total) / 60);
    return { ...number, count: BigInt(countAsMinutes), total: BigInt(totalAsMinutes) };
  }
}

function numberToPercent(number: FormattableNumber): FormattableNumber {
  if (typeof number === 'number') {
    return number;
  } else if (typeof number === 'bigint') {
    return number;
  } else {
    console.warn(
      'Percentage values should not be represened as fractions. Use scalar values with unit percentage instead.',
    );
    const countAsPercentage = (Number(number.count) / Number(number.total)) * 100;
    return { ...number, count: BigInt(Math.round(countAsPercentage)), total: 100n };
  }
}

/**
 * Converts a number formatted with a billion (B) compact notation to a number formatted with a giga
 * (G) compact notation.
 *
 * @remarks
 * Fun note: "Giga" means 10^9 in SI units. "Billion" is ambiguous because in the US it means
 * 1,000,000,000 (10^9) and in other countries like UK/EU it is used as: 1,000,000,000,000 (10^12).
 * Using giga avoids confusion.
 */
function unitBillionToGiga(parts: Intl.NumberFormatPart[]): Intl.NumberFormatPart[] {
  return parts.map((part) => {
    if (part.type === 'compact' && part.value === 'B') {
      // Replace the ambiguous billion (B) with the explicit giga (G).
      return { ...part, value: 'G' };
    } else {
      return part;
    }
  });
}

function addSpaceBeforeCompactSymbol(parts: Intl.NumberFormatPart[]): Intl.NumberFormatPart[] {
  return parts.reduce<{ result: Intl.NumberFormatPart[]; compactPosition: number }>(
    (acc, part, index, all) => {
      if (part.type === 'compact') {
        // We only add a spece if the compact symbole is followed by a unit.
        const hasUnit = all.slice(index + 1).some((p) => p.type === 'unit');
        if (hasUnit) {
          return {
            ...acc,
            result: [...acc.result, { type: 'literal', value: ' ' }, part],
            compactPosition: index,
          };
        } else {
          return {
            ...acc,
            result: [...acc.result, part],
            compactPosition: index,
          };
        }
      } else if (
        acc.compactPosition + 1 === index &&
        part.type === 'literal' &&
        part.value === ' '
      ) {
        return acc;
      } else {
        return { ...acc, result: [...acc.result, part] };
      }
    },
    { result: [], compactPosition: -Infinity },
  ).result;
}

export function getBandwithCompactSymbol(bytes: number | bigint): Intl.NumberFormatPart[] {
  const KILOBYTE = 1000;
  const MEGABYTE = KILOBYTE * 1000;
  const GIGABYTE = MEGABYTE * 1000;
  const TERABYTE = GIGABYTE * 1000;
  const PETABYTE = TERABYTE * 1000;
  const compactSymbole = ((bytes) => {
    if (bytes >= PETABYTE) {
      return 'P';
    } else if (bytes >= TERABYTE) {
      return 'T';
    } else if (bytes >= GIGABYTE) {
      return 'G';
    } else if (bytes >= MEGABYTE) {
      return 'M';
    } else if (bytes > 0) {
      return undefined;
    }
  })(bytes);
  if (compactSymbole === undefined) {
    return [{ type: 'unit', value: 'B' }];
  } else {
    return [
      // { type: 'compact', value: compactSymbole },
      { type: 'unit', value: 'B' },
    ];
  }
}
