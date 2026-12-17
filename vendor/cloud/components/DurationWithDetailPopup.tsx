'use client';

import {
  Button,
  cn,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  toast,
} from '@repo/bytes-react';

import {
  readableDurationAsTimecode,
  readableDurationSpelledOut,
} from '@/lib/readable-values/readable-time';

interface DurationWithDetailPopupProps {
  /** The duration, in milliseconds. */
  durationMs: number;
  className?: string;
  /** Custom trigger content. Defaults to the clock reading. */
  children?: React.ReactNode;
  /** Side of the trigger to show the popup. Defaults to "right". */
  side?: 'top' | 'right' | 'bottom' | 'left';
}

/**
 * The forms offered, in the order the popup lists them: the exact unit conversions ascending, then
 * the reading that spells the units out. The clock reading itself is not a row — it is already on
 * screen as the trigger. Doubles as the source of the row type, so a new form can't be added to one
 * and forgotten in the other.
 */
const DURATION_FORMS = ['spelledOut', 'seconds', 'milliseconds'] as const;

type DurationForm = (typeof DURATION_FORMS)[number];

/**
 * A duration rendered as a monospace clock reading, with the same forms-and-copy popup
 * `TimestampWithDetailPopup` gives a timestamp.
 *
 * The clock reading is scannable down a column but deliberately leaves its units implicit, and an
 * accumulated hour count (`220:32:07`) hides the days a reader may actually want. The popup is
 * where both come back: the same duration in milliseconds and seconds, plus the spelled-out
 * reading, each a click from the clipboard.
 */
export function DurationWithDetailPopup(props: DurationWithDetailPopupProps) {
  // No useMemo: React Compiler memoizes these, and none of it is expensive enough to hand-tune.
  const rows = {
    milliseconds: {
      label: 'As milliseconds',
      // The value as measured — every other row is derived from this one.
      value: String(props.durationMs),
      description: 'Duration in milliseconds',
    },
    seconds: {
      label: 'As seconds',
      // Exact: milliseconds over a thousand can't produce more than three decimals.
      value: String(props.durationMs / 1_000),
      description: 'Duration in seconds',
    },
    spelledOut: {
      label: 'Spelled out',
      value: readableDurationSpelledOut(props.durationMs),
      description: 'Spelled-out duration',
    },
  } as const satisfies Record<DurationForm, { label: string; value: string; description: string }>;

  const copy = (form: DurationForm) => {
    const { value, description } = rows[form];
    navigator.clipboard.writeText(value).then(
      () => {
        toast.info('Copied to clipboard', {
          id: `duration-${form}-${value}`,
          description: `${description} copied to clipboard: "${value}"`,
        });
      },
      (err) => {
        console.error(err);
        toast.error('Copy to clipboard failed', {
          id: `duration-copy-error-${value}`,
          description: `Failed to copy duration to clipboard: "${err}"`,
        });
      },
    );
  };

  return (
    <HoverCard openDelay={150} closeDelay={100}>
      <HoverCardTrigger asChild>
        <span className={cn('font-mono', props.className)}>
          {props.children ?? readableDurationAsTimecode(props.durationMs)}
        </span>
      </HoverCardTrigger>
      <HoverCardContent side={props.side ?? 'right'} className="z-[100] p-1.5">
        <div className="flex flex-col gap-px">
          {DURATION_FORMS.map((form) => (
            <Button
              key={form}
              variant="ghost"
              size="sm"
              className="hover:bg-bg2 justify-start whitespace-nowrap"
              onClick={(event) => {
                // The popup opens from inside a clickable table row; without this the row's own
                // activation navigates away as the copy fires.
                event.stopPropagation();
                copy(form);
              }}
              title={rows[form].label}
            >
              <span className="text-fg2 w-[12ch] truncate text-left whitespace-nowrap">
                {rows[form].label}
              </span>
              <span className="font-mono whitespace-nowrap">{rows[form].value}</span>
            </Button>
          ))}
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
