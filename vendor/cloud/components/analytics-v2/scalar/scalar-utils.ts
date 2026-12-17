import type { Timestamp } from '@bufbuild/protobuf/wkt';

import type {
  Analytics_LinkInfo,
  AnalyticsResponseObject,
  AnalyticsScalarData,
  AnalyticsScalarData_Custom_Fraction,
  AnalyticsUnit_Type,
} from '@/gen/proto/cloud_analytics_pb';
import type { ReadableValueFormat, ValueWithUnit } from '@/lib/readable-value';
import {
  readableTimestamp,
  readableValueByUnitParts,
  valueWithUnitToString,
} from '@/lib/readable-value';
import { safeBigIntToNumber } from '@/lib/util';

type ScalarData =
  | {
      type: 'number';
      name: string;
      value: number;
      unit: AnalyticsUnit_Type | undefined;
    }
  | {
      type: 'timestamp';
      name: string;
      value: Timestamp;
    }
  | {
      type: 'string';
      name: string;
      value: string;
    }
  | {
      type: 'boolean';
      name: string;
      value: boolean;
    }
  | {
      type: 'fraction';
      name: string;
      value: AnalyticsScalarData_Custom_Fraction;
      unit: AnalyticsUnit_Type | undefined;
    }
  | undefined;

function parseScalarValue(oneOfScalar: AnalyticsScalarData): ScalarData {
  switch (oneOfScalar.scalar.case) {
    case 'uint64Value':
    case 'floatValue':
      return {
        type: 'number',
        name: oneOfScalar.name,
        value: safeBigIntToNumber(oneOfScalar.scalar.value),
        unit: oneOfScalar.unit?.type,
      };

    case 'timeStamp':
      return {
        type: 'timestamp',
        name: oneOfScalar.name,
        value: oneOfScalar.scalar.value,
      };

    case 'stringValue':
      return {
        type: 'string',
        name: oneOfScalar.name,
        value: oneOfScalar.scalar.value,
      };

    case 'boolValue':
      return {
        type: 'boolean',
        name: oneOfScalar.name,
        value: oneOfScalar.scalar.value,
      };

    case 'custom':
      switch (oneOfScalar.scalar.value.custom.case) {
        case 'fraction':
          return {
            type: 'fraction',
            name: oneOfScalar.name,
            value: oneOfScalar.scalar.value.custom.value,
            unit: oneOfScalar.unit?.type,
          };
        default:
          return undefined;
      }
    case undefined:
      return undefined;
  }
}

export function getScalarFractionValue(
  fractionScalar: AnalyticsScalarData,
): AnalyticsScalarData_Custom_Fraction | undefined {
  const scalar = parseScalarValue(fractionScalar);
  if (scalar?.type === 'fraction') {
    return scalar.value;
  } else {
    return undefined;
  }
}

export function getScalarNumberValue(
  maybeNumberScalar: AnalyticsScalarData | undefined,
): number | undefined {
  if (
    maybeNumberScalar?.scalar?.case === 'floatValue' ||
    maybeNumberScalar?.scalar?.case === 'uint64Value'
  ) {
    const scalar = parseScalarValue(maybeNumberScalar);
    if (scalar?.type === 'number') {
      return scalar.value;
    }
  }
  return undefined;
}

export function getScalarStringValue(
  maybeStringScalar: AnalyticsScalarData | undefined,
): string | undefined {
  if (maybeStringScalar?.scalar?.case === 'stringValue') {
    return maybeStringScalar.scalar.value;
  } else {
    return undefined;
  }
}

export function getScalarBooleanValue(
  maybeStringScalar: AnalyticsScalarData | undefined,
): boolean | undefined {
  if (maybeStringScalar?.scalar?.case === 'boolValue') {
    return maybeStringScalar.scalar.value;
  } else {
    return undefined;
  }
}

export function getScalarLinkInfo(
  maybeLinkInfoScalar: AnalyticsScalarData | undefined,
): Analytics_LinkInfo | undefined {
  if (
    maybeLinkInfoScalar?.scalar?.case === 'custom' &&
    maybeLinkInfoScalar.scalar.value.custom.case === 'linkInfo'
  ) {
    return maybeLinkInfoScalar.scalar.value.custom.value;
  } else {
    return undefined;
  }
}

export function getScalarLinkInfoList(
  maybeLinkInfoListScalar: AnalyticsScalarData | undefined,
): Analytics_LinkInfo[] | undefined {
  if (
    maybeLinkInfoListScalar?.scalar?.case === 'custom' &&
    maybeLinkInfoListScalar.scalar.value.custom.case === 'linkInfoList'
  ) {
    return maybeLinkInfoListScalar.scalar.value.custom.value.linkInfos;
  } else {
    return undefined;
  }
}

/**
 * @deprecated Old way of rendering scalar values switch to `readableNumberWithUnitAsParts`.
 * @see {@link readableNumberWithUnitAsParts}
 */
export function readableScalarValueParts(
  scalar: AnalyticsScalarData,
  format: ReadableValueFormat = 'full',
): ValueWithUnit {
  const _scalar = parseScalarValue(scalar);
  if (_scalar === undefined) return { value: '-' };

  switch (_scalar.type) {
    case 'number':
      return readableValueByUnitParts(_scalar.value, _scalar.unit, format);
    case 'fraction':
      return {
        value: `${_scalar.value.count} / ${_scalar.value.total}`,
        // TODO: fractions with units
        // unit: `/  ${_scalar.value.total} mins`,
      };
    case 'timestamp':
      return { value: readableTimestamp(_scalar.value) };
    case 'string':
      return { value: _scalar.value };
    case 'boolean':
      return { value: _scalar.value ? 'True' : 'False' };
    default:
      return { value: '–' };
  }
}

/**
 * @deprecated Old way of rendering scalar values switch to {@link `readableScalar`}.
 * @see {@link readableScalar}
 */
export function readableScalarValue(
  scalar: AnalyticsScalarData,
  format: ReadableValueFormat = 'full',
): string {
  return valueWithUnitToString(readableScalarValueParts(scalar, format));
}

export function getScalarData(
  opData: AnalyticsResponseObject | undefined,
): AnalyticsScalarData | undefined {
  if (
    opData?.data?.object.case === 'scalar' &&
    opData.data.object.value.scalar.case !== undefined
  ) {
    return opData.data.object.value;
  } else {
    return undefined;
  }
}
