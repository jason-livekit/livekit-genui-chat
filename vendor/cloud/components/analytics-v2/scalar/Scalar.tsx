import * as React from 'react';
import { CopyToClipboard } from '@repo/bytes-react';

import type { AnalyticsScalarData } from '@/gen/proto/cloud_analytics_pb';
import type { ReadableValueFormat } from '@/lib/readable-value';
import { splitAroundSlash } from '@/lib/readable-values/readable-fractions';
import { readableNumberAsParts } from '@/lib/readable-values/readable-numbers';
import { readableScalar, readableScalarAsParts } from '@/lib/readable-values/readable-scalar';
import { NoContentCell } from '../tables/table-cell-renderer/table-cell-renderer/NoContentCell';
import { LinkTo } from '../LinkTo';

export function Scalar(
  props: React.PropsWithChildren<{ data: AnalyticsScalarData; format?: ReadableValueFormat }>,
) {
  const scalar = props.data.scalar;

  switch (scalar.case) {
    case 'custom': {
      switch (scalar.value.custom.case) {
        case 'fraction': {
          const parts = readableNumberAsParts(scalar.value.custom.value, {
            unit: props.data.unit?.type,
            formatOptions: { notation: 'compact' },
          });
          const [firstPart, secondPart] = splitAroundSlash(parts);
          const accentClass = 'text-3xl text-fgAccentPrimary1';
          const notSoAccentClass = 'text-xl text-fgAccentPrimary2';
          return (
            <div className="m-2 w-fit max-w-full overflow-hidden lg:m-4">
              <span className={accentClass}>
                {firstPart.map((p, index) =>
                  ['unit', 'compact'].includes(p.type) ? (
                    <span key={`${index}${p.value}`} className={notSoAccentClass}>
                      {p.value}
                    </span>
                  ) : (
                    p.value
                  ),
                )}
              </span>
              {secondPart.length === 0 ? null : (
                <span className={notSoAccentClass}>
                  <span> / </span>
                  {secondPart.map((p) => p.value).join('')}
                </span>
              )}
            </div>
          );
        }
        // TODO: Check all scalar with linkInfo and if we can remove their custom implementations and use this instead.
        // case 'linkInfo': {
        //   return <LinkTo linkInfo={scalar.value.custom.value} variant="badge" />;
        // }
      }
      break;
    }
    case 'uint64Value':
    case 'timeStamp':
    case 'stringValue':
    case 'floatValue':
    case 'boolValue': {
      const visibleValueParts = readableScalarAsParts(props.data, {
        numberFormatOptions: {
          unit: props.data.unit?.type,
          formatOptions: { notation: 'standard' },
        },
      });

      const { firstPart, secondPart } = visibleValueParts.reduce<{
        firstPart: string[];
        secondPart: string[];
        switchToSecondPart: boolean;
      }>(
        (acc, part) => {
          if (
            (part.type === 'literal' && part.value === ' ') ||
            part.type === 'compact' ||
            part.type === 'unit'
          ) {
            acc.switchToSecondPart = true;
          }
          if (part.value === ' ') {
            return acc;
          }

          if (acc.switchToSecondPart) {
            acc.secondPart.push(part.value);
          } else {
            acc.firstPart.push(part.value);
          }
          return acc;
        },
        { firstPart: [], secondPart: [], switchToSecondPart: false },
      );
      if (firstPart.length === 0) {
        return null;
      }
      const exactHoverValue = visibleValueParts.map((part) => part.value).join('');

      return (
        <div
          className="ph-no-capture m-2 w-fit max-w-full overflow-hidden lg:m-4"
          title={exactHoverValue}
        >
          <span className="text-fgAccentPrimary1 text-3xl">{firstPart.join('')}</span>
          {secondPart.length === 0 ? null : (
            <span className="text-fgAccentPrimary2 ml-1 text-xl">{secondPart.join('')}</span>
          )}
        </div>
      );
    }
  }
}

/**
 * Compact, single-line scalar renderer used inside small tiles where vertical
 * space is too constrained for the full `Scalar` typography. Truncates long
 * values, falls back to `NoContentCell` for empty strings, and exposes a
 * hover-revealed copy-to-clipboard affordance.
 */
export function ScalarSmall(props: { data: AnalyticsScalarData }) {
  let str = '';
  switch (props.data.scalar.case) {
    case 'uint64Value':
    case 'timeStamp':
    case 'stringValue':
    case 'floatValue':
    case 'boolValue': {
      str = readableScalar(props.data, {
        timestampFormatOptions: {
          formatOptions: {
            dateStyle: 'medium',
            timeStyle: 'medium',
          },
        },
      });
      break;
    }
    case 'custom': {
      switch (props.data.scalar.value.custom.case) {
        case 'fraction': {
          str = readableScalar(props.data, {
            timestampFormatOptions: {
              formatOptions: {
                dateStyle: 'medium',
                timeStyle: 'medium',
              },
            },
          });
          break;
        }
        case 'linkInfo': {
          return <LinkTo linkInfo={props.data.scalar.value.custom.value} variant="badge" />;
        }
      }
    }
  }

  return (
    <div className="relative flex items-center">
      <span className="ph-no-capture block truncate" title={str}>
        {str !== '' ? str : <NoContentCell />}
      </span>
      <CopyToClipboard
        className="text-fg4 absolute -top-1 -right-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        textToCopy={str}
      />
    </div>
  );
}
