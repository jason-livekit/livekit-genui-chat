import { cn, Skeleton } from '@repo/bytes-react';

import {
  AnalyticsLayout_Tile_Height,
  AnalyticsLayout_Tile_Width,
} from '@/gen/proto/cloud_analytics_pb';
import { DeltaMark, type StatDelta } from './StatDelta';
import { Frame } from './Frame';

/** A movement mark beside what it was measured against. */
export interface StatTileDelta extends StatDelta {
  /** What it was compared with, e.g. `vs prev 30d`. */
  caption: string;
}

/**
 * One KPI stat as a small analytics tile — the same `Frame` + plain-value treatment the analytics
 * pages use for their scalar tiles (label + ⓘ heading, value rendered like `ScalarSmall`).
 */
export function StatTile(props: {
  label: string;
  tooltip: string;
  /** `undefined` = the figure wasn't measured here — distinct from 0. */
  value: string | undefined;
  /** Hover title for the value, when the shown figure is abbreviated. Defaults to the value. */
  valueTitle?: string;
  /**
   * A marker about the figure, never a second figure. Sits beside the value on a `Small` tile,
   * which lays its content out in a row; a taller tile stacks it under the value instead.
   */
  badge?: React.ReactNode;
  width?: AnalyticsLayout_Tile_Width;
  /** Ink for the value, for a figure that is itself the alarm. */
  valueClassName?: string;
  /** What to say in place of an unmeasured figure. */
  emptyLabel?: string;
  /** Omitted when there is nothing to compare with — a new project must not read "+100%". */
  delta?: StatTileDelta;
  /** A second line under the value — what the figure points at, e.g. the agents behind a count. */
  caption?: React.ReactNode;
  /** The query behind this figure hasn't answered yet — mask the value rather than show a 0. */
  loading?: boolean;
  /**
   * Overrides the height this tile would pick for itself. A row of tiles passes one value to all
   * of them: `Small` is a fixed height, so a row that mixes it with `Dynamic` renders ragged.
   */
  height?: AnalyticsLayout_Tile_Height;
  /** Makes the whole tile clickable. */
  onClick?: () => void;
  /**
   * What the click does, appended to `label` as the button's accessible name
   * ("Total sessions, open sessions"). Without it the button is named by `label` alone.
   */
  clickActionLabel?: string;
}) {
  // A `Small` tile's content box is a single line tall, and a second line in it gets taken out of
  // the first: flex compresses the value to fit and the tile clips the glyphs. Two lines means the
  // tile has to size to them.
  const secondLine = props.delta !== undefined || props.caption !== undefined;
  const height =
    props.height ??
    (secondLine ? AnalyticsLayout_Tile_Height.Dynamic : AnalyticsLayout_Tile_Height.Small);
  // Follows the resolved height, not this tile's own content: in a row held at `Dynamic` by a
  // taller neighbour, centring this value would float it off the line the others sit on.
  const compact = height === AnalyticsLayout_Tile_Height.Small;
  // `min-h-11` holds the two-line height (44px with the padding) even when the loaded tile has
  // no second line — a tile whose delta never arrives must not shrink after its loading mask, and
  // must not sit shorter than a sibling that got one. Only for tiles that can load (`loading` was
  // passed): a tile that renders with its data from the start (the evaluation panels) has no
  // mask to match and keeps its natural height.
  const content = (
    <div
      className={cn(
        'relative flex',
        compact ? 'items-center' : 'flex-col pb-2',
        !compact && props.loading !== undefined && 'min-h-11',
      )}
    >
      {props.loading ? (
        compact ? (
          <Skeleton className="h-4 w-full" />
        ) : (
          // Two bars in the loaded lines' own boxes — the value line (20px) and the second
          // line (16px) that a non-compact tile carries — so the tile holds its height when
          // the data lands.
          <>
            <Skeleton className="my-0.5 h-4 w-16" />
            <Skeleton className="my-0.5 h-3 w-24" />
          </>
        )
      ) : props.value !== undefined ? (
        <span
          className={cn('block flex-none truncate', props.valueClassName)}
          title={props.valueTitle ?? props.value}
        >
          {props.value}
        </span>
      ) : (
        <span className="text-fg4 block flex-none truncate">
          {props.emptyLabel ?? 'Not measured'}
        </span>
      )}
      {/* Not gated on the value: the badge is about the figure's subject, so an unnamed agent
          still carries its marker. */}
      {!props.loading && props.badge !== undefined && (
        <span className="ml-1 flex flex-none items-center">{props.badge}</span>
      )}
      {!props.loading && props.value !== undefined && props.delta && (
        <span className="text-fg4 flex flex-none items-center gap-1 text-xs">
          <DeltaMark change={props.delta.change} worseWhen={props.delta.worseWhen} />
          <span className="truncate">{props.delta.caption}</span>
        </span>
      )}
      {!props.loading && props.value !== undefined && props.caption}
    </div>
  );
  return (
    <Frame
      label={props.label}
      description={props.tooltip}
      width={props.width ?? AnalyticsLayout_Tile_Width.W_1_3}
      height={height}
    >
      {props.onClick === undefined ? (
        content
      ) : (
        <button
          type="button"
          onClick={props.onClick}
          aria-label={
            props.clickActionLabel === undefined
              ? props.label
              : `${props.label}, ${props.clickActionLabel}`
          }
          className={cn(
            'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 h-full w-full',
            'cursor-pointer text-left focus-visible:ring-1 focus-visible:ring-offset-2',
            'focus-visible:outline-hidden',
          )}
        >
          {content}
        </button>
      )}
    </Frame>
  );
}
