'use client';

import { Popover, PopoverAnchor, PopoverContent, useTheme } from '@repo/bytes-react';

import { dragSelectStyle } from './chart-helper';

/**
 * One action row: a label and what picking it does. Picking any row dismisses the menu — a caller's
 * `onSelect` never has to call `onDismiss` itself.
 */
export type ChartAction = { label: string; onSelect: () => void };

/**
 * A brush's own drill-down entry, curried with the range it was drawn over — `LineChart`/
 * `Histogram`'s `brushActions` prop, bound into a plain `ChartAction` once a drag actually finishes
 * and the range is known.
 */
export type BrushAction = { label: string; onSelect: (startMs: number, endMs: number) => void };

/**
 * Lifts the menu so the first action's row sits level with the anchor point — the pointer then only
 * travels right onto it, never down. Half a row (28px: text-xs on a 16px line plus py-1.5) plus the
 * content's top padding (4px), border (1px), and anchor gap (4px).
 */
const FIRST_ACTION_LIFT_PX = 23;

function ActionRow(props: ChartAction & { onPicked: () => void }): React.JSX.Element {
  return (
    <button
      type="button"
      className="text-fg1 hover:bg-bg3 focus-visible:bg-bg3 cursor-pointer rounded px-2 py-1.5 text-left text-xs outline-hidden transition-colors"
      onClick={() => {
        props.onSelect();
        props.onPicked();
      }}
    >
      {props.label}
    </button>
  );
}

/**
 * The popover a finished brush opens when the tile has range actions to offer ("Zoom to selection",
 * "View sessions"): the selection stays on screen until a row is picked or the menu is dismissed.
 */
export function ChartActionsMenu(props: {
  /** Canvas-relative; the popover's first row lands here. */
  anchor: { x: number; y: number };
  /**
   * The brushed range's redrawn overlay rect — the zoom plugin erases its own drag rectangle when
   * the chart un-zooms.
   */
  overlayRect?: { left: number; top: number; width: number; height: number };
  actions: ChartAction[];
  onDismiss: () => void;
}): React.JSX.Element | null {
  const { resolvedTheme } = useTheme();
  if (props.actions.length === 0) return null;
  const rectStyle = dragSelectStyle(resolvedTheme === 'light' ? 'light' : 'dark');

  return (
    <Popover
      open
      onOpenChange={(open) => {
        if (!open) props.onDismiss();
      }}
    >
      {props.overlayRect && (
        <div
          className="pointer-events-none absolute"
          style={{
            left: props.overlayRect.left,
            top: props.overlayRect.top,
            width: props.overlayRect.width,
            height: props.overlayRect.height,
            backgroundColor: rectStyle.backgroundColor,
          }}
        />
      )}
      <PopoverAnchor asChild>
        <div
          className="pointer-events-none absolute size-0"
          style={{ left: props.anchor.x, top: props.anchor.y - FIRST_ACTION_LIFT_PX }}
        />
      </PopoverAnchor>
      <PopoverContent side="bottom" align="start" className="flex min-w-56 flex-col gap-0.5 p-1">
        {props.actions.map((action) => (
          <ActionRow key={action.label} {...action} onPicked={props.onDismiss} />
        ))}
      </PopoverContent>
    </Popover>
  );
}
