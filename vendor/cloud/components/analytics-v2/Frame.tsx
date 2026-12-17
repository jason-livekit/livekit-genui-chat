import dynamic from 'next/dynamic';
import { cn, ToggleTip } from '@repo/bytes-react';

import {
  AnalyticsLayout_Tile_Height,
  AnalyticsLayout_Tile_Width,
} from '@/gen/proto/cloud_analytics_pb';
import type { TileDebugHelperProps } from './TileDebugHelper';

const TileDebugHelper = dynamic(() =>
  import('./TileDebugHelper').then((mod) => mod.TileDebugHelper),
);

export function Frame(
  props: React.PropsWithChildren<{
    label: string;
    description: string;
    width?: AnalyticsLayout_Tile_Width;
    height?: AnalyticsLayout_Tile_Height;
    state?: 'loading' | 'reloading' | 'idle';
    debugInfo?: TileDebugHelperProps;
    /** Rendered right after the label — e.g. a count pill. `label` stays a string for `title`. */
    labelAdornment?: React.ReactNode;
    /** Controls on the heading line, right-aligned — e.g. a tile's view toggle. */
    headerActions?: React.ReactNode;
    /** For a tile placed where the parent decides its box, such as the issue drawer. */
    className?: string;
  }>,
) {
  const tileDimensions = tileDimensionsToCssClasses(
    props.width ?? AnalyticsLayout_Tile_Width.W_full,
    props.height ?? AnalyticsLayout_Tile_Height.Small,
  );
  const state = props.state ?? 'idle';

  // The heading row grows to its content only when a header control (`headerActions`) is
  // present — a control can stand taller than the 1.5rem cap. Without one, the cap stays:
  // it keeps every pre-existing tile pixel-identical.
  const headerRow =
    props.headerActions === undefined
      ? 'grid-rows-[minmax(0px,1.5rem)_minmax(0px,1fr)]'
      : 'grid-rows-[auto_minmax(0px,1fr)]';

  return (
    <div
      className={cn(
        'border-separator1 bg-bg1 group grid gap-1 overflow-hidden rounded-md border pt-3 text-sm',
        headerRow,
        tileDimensions,
        props.className,
      )}
    >
      <FrameHeading
        label={props.label}
        description={props.description}
        labelAdornment={props.labelAdornment}
        headerActions={props.headerActions}
        className={cn('px-3', props.height !== AnalyticsLayout_Tile_Height.Small && 'mb-2')}
      >
        {props.debugInfo && <TileDebugHelper {...props.debugInfo} />}
      </FrameHeading>
      <div data-state={state} className="frame-content-container text-fg1">
        {props.children}
      </div>
    </div>
  );
}

/**
 * A tile's heading row on its own, for content that already sits inside another border and
 * cannot nest a second `Frame` — the Quality overview's metric cards. One place owns the
 * heading type and the toggle-tip either way.
 */
export function FrameHeading(
  props: React.PropsWithChildren<{
    label: string;
    description: string;
    labelAdornment?: React.ReactNode;
    headerActions?: React.ReactNode;
    className?: string;
  }>,
) {
  return (
    <div className={cn('flex max-w-full items-center gap-1', props.className)}>
      <h3 className="text-group-heading shrink truncate font-semibold" title={props.label}>
        {props.label}
      </h3>
      {props.labelAdornment !== undefined && (
        <span className="flex flex-none items-center">{props.labelAdornment}</span>
      )}
      {props.description && (
        <ToggleTip>
          {/* Descriptions may carry paragraph breaks — a wall of one paragraph goes unread. */}
          <span className="whitespace-pre-line">{props.description}</span>
        </ToggleTip>
      )}
      {props.headerActions !== undefined && (
        <div className="ml-auto flex flex-none items-center">{props.headerActions}</div>
      )}
      {props.children}
    </div>
  );
}

function tileDimensionsToCssClasses(
  width: AnalyticsLayout_Tile_Width,
  height: AnalyticsLayout_Tile_Height,
): string {
  function getWidthInCols(width: AnalyticsLayout_Tile_Width) {
    switch (width) {
      case AnalyticsLayout_Tile_Width.W_1_4: {
        return 'col-span-full @3xl:col-span-6 @6xl:col-span-3';
      }
      case AnalyticsLayout_Tile_Width.W_1_2: {
        return 'col-span-full @3xl:col-span-full @6xl:col-span-6';
      }
      case AnalyticsLayout_Tile_Width.W_1_3: {
        return 'col-span-full @3xl:col-span-6 @6xl:col-span-4';
      }
      case AnalyticsLayout_Tile_Width.W_2_3: {
        return 'col-span-full @3xl:col-span-full @6xl:col-span-8';
      }
      case AnalyticsLayout_Tile_Width.W_3_4: {
        return 'col-span-full @3xl:col-span-full @6xl:col-span-9';
      }
      case AnalyticsLayout_Tile_Width.W_full:
      default: {
        return 'col-span-full';
      }
    }
  }
  function getHeight(height: AnalyticsLayout_Tile_Height): string {
    switch (height) {
      case AnalyticsLayout_Tile_Height.Small:
      default: {
        return 'h-20';
      }
      case AnalyticsLayout_Tile_Height.Medium: {
        return 'h-57.5';
      }
      case AnalyticsLayout_Tile_Height.Large: {
        return 'h-75';
      }
      case AnalyticsLayout_Tile_Height.Dynamic: {
        return 'h-auto';
      }
    }
  }
  return `${getWidthInCols(width)} ${getHeight(height)}`;
}
