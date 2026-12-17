'use client';

import { useCallback, useMemo } from 'react';
import {
  Button,
  cn,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  toast,
} from '@repo/bytes-react';

import { getReadableTimezone, getTimezone } from '@/lib/intl';
import dayjs from '@/lib/lk-dayjs';
import {
  normalizeTimestampMs,
  readableTimecodeParts,
  readableTimestamp,
  type FormattableTimestamp,
} from '@/lib/readable-values/readable-time';
import { timestampToDateTimePrecise } from '@/lib/time-utils';

interface TimestampWithDetailPopupProps {
  timestamp: FormattableTimestamp;
  className?: string;
  formatOptions?: Intl.DateTimeFormatOptions;
  /** Custom display content. If not provided, uses readableTimestamp with formatOptions. */
  children?: React.ReactNode;
  /** Side of the trigger to show the popup. Defaults to "right". */
  side?: 'top' | 'right' | 'bottom' | 'left';
  /**
   * Extra classes for the hover popup content. Use to raise its z-index above a high-stacking
   * container such as a modal sheet, whose content can otherwise paint over the default `z-[100]`.
   */
  contentClassName?: string;
  /** Show relative time (e.g. "2 hours ago") as the main display instead of an absolute timestamp. */
  relativeTime?: boolean;
  /**
   * Show a fixed-width, locale-independent timecode (e.g. `AUG 25 09:39:34.09`) as the main
   * display, rendered in the monospace face with the date and fractional second de-emphasized.
   * Takes precedence over `formatOptions`; `children` and `relativeTime` still win over it.
   */
  timecode?: boolean;
}

type TimestampForm = 'localTime' | 'utcTime' | 'posixTime' | 'relativeTime';

export function TimestampWithDetailPopup(props: TimestampWithDetailPopupProps) {
  const rows = useMemo(() => {
    const timeZone = getTimezone();
    const tsInMs = normalizeTimestampMs(props.timestamp);

    return {
      localTime: {
        label: getReadableTimezone(),
        value: timestampToDateTimePrecise(tsInMs, { timeZone }),
      },
      utcTime: {
        label: 'UTC',
        value: timestampToDateTimePrecise(tsInMs, { timeZone: 'UTC' }),
      },
      posixTime: {
        label: 'Timestamp (ms)',
        value: tsInMs.toFixed(0),
      },
      relativeTime: {
        label: 'Relative time',
        value: dayjs(tsInMs).fromNow(),
      },
    } as const satisfies Record<TimestampForm, { label: string; value: string }>;
  }, [props.timestamp]);

  const handleClick = useCallback(
    (rowKind: TimestampForm) => {
      const title = 'Copied to clipboard';
      const textToCopy = rows[rowKind].value;
      navigator.clipboard.writeText(textToCopy).then(
        () => {
          switch (rowKind) {
            case 'localTime':
              toast.info(title, {
                id: `timestamp-local-time-${textToCopy}`,
                description: `Timestamp in local time (${getReadableTimezone()}) copied to clipboard: "${textToCopy}"`,
              });
              break;
            case 'utcTime':
              toast.info(title, {
                id: `timestamp-utc-time-${textToCopy}`,
                description: `UTC timestamp copied to clipboard: "${textToCopy}"`,
              });
              break;
            case 'posixTime':
              toast.info(title, {
                id: `timestamp-posix-time-${textToCopy}`,
                description: `POSIX timestamp (ms) copied to clipboard: "${textToCopy}"`,
              });
              break;
            case 'relativeTime':
              toast.info(title, {
                id: `timestamp-relative-time-${textToCopy}`,
                description: `Relative time copied to clipboard: "${textToCopy}"`,
              });
              break;
          }
        },
        (err) => {
          console.error(err);
          toast.error(`Copy to clipboard failed`, {
            id: `timestamp-copy-error-${textToCopy}`,
            description: `Failed to copy timestamp to clipboard: "${err}"`,
          });
        },
      );
    },
    [rows],
  );

  const formatOptions = useMemo(() => {
    return props.formatOptions === undefined
      ? ({
          dateStyle: 'medium',
          timeStyle: 'medium',
        } as const satisfies Intl.DateTimeFormatOptions)
      : props.formatOptions;
  }, [props.formatOptions]);

  const displayContent =
    props.children ??
    (props.timecode && !props.relativeTime ? (
      <Timecode timestamp={props.timestamp} />
    ) : (
      readableTimestamp(props.timestamp, {
        formatOptions,
        relativeTime: props.relativeTime,
      })
    ));

  return (
    <HoverCard openDelay={150} closeDelay={100}>
      <HoverCardTrigger asChild>
        <span className={props.timecode ? cn('font-mono', props.className) : props.className}>
          {displayContent}
        </span>
      </HoverCardTrigger>
      <HoverCardContent
        side={props.side ?? 'right'}
        className={cn('z-100 p-1.5', props.contentClassName)}
        // The content is portaled, but React events still bubble to whatever wraps the trigger,
        // such as a menu button that opens on pointer down.
        onPointerDown={(event) => event.stopPropagation()}
      >
        <div className="flex flex-col gap-px">
          {Object.entries(rows).map(([rowKind, row]) => (
            <Button
              key={rowKind}
              variant="ghost"
              size="sm"
              className="hover:bg-bg2 justify-start whitespace-nowrap"
              onClick={(event) => {
                handleClick(rowKind as TimestampForm);
                event.stopPropagation();
              }}
              title={row.label}
            >
              <Row label={row.label} value={row.value} />
            </Button>
          ))}
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

/**
 * A timecode with everything but the time of day dimmed: two rows in a table differ in their
 * seconds far more often than in their date, so that is what the eye should land on first.
 *
 * Both sides of the contrast are pinned rather than inherited — `Table` colors its cells `fg2`, so
 * an emphasized segment that merely inherited would come out the same weight as the dimmed ones.
 */
function Timecode(props: { timestamp: FormattableTimestamp }) {
  const { date, time, fractionalSecond } = readableTimecodeParts(props.timestamp);
  return (
    <>
      <span className="text-fg3">{date} </span>
      <span className="text-fg1">{time}</span>
      <span className="text-fg3">{fractionalSecond}</span>
    </>
  );
}

function Row(props: { label: string; value: string }) {
  return (
    <>
      <span className="text-fg2 w-[15ch] truncate text-left whitespace-nowrap">{props.label}</span>
      <span className="font-mono whitespace-nowrap">{props.value}</span>
    </>
  );
}
