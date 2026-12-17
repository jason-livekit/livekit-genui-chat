'use client';

import type { OutlierPoint } from './percentile-box-stats';
import { spreadCoincident } from './percentile-label-layout';

/**
 * One column's out-of-fence observations: beeswarm-spread dots, counted piles,
 * and the collapsed beyond-count mark.
 *
 * Every dot gets the same solid border — an off-scale one pins to the plot edge,
 * and sitting hard against the edge already reads as "beyond this"; a second,
 * dashed encoding for it was noise. A pile of exactly-equal turns is one counted
 * mark instead (see `collapsePiles`): the beyond-count halo plus an ×N chip,
 * since a chain of interchangeable dots at one y says nothing a number doesn't.
 * Each mark carries its own tooltip — the dot's turn (or pile count) and value
 * live on the mark itself, never in a gutter list beside the column.
 */
export function OutlierDots(props: {
  /** The column's dot marks, after `collapsePiles` — value-ascending. */
  dotMarks: (OutlierPoint & { count: number })[];
  /** Out-of-fence count above `DOT_MAX_N`, where dots give way to one mark. */
  beyondCount: number;
  /** The slowest observation — where the beyond-count mark sits. */
  max: number;
  color: string;
  topPct: (v: number) => number;
  formatValue: (v: number) => string;
  /** Plot height in px — `spreadCoincident` converts % gaps back into pixels. */
  plotHeightPx: number;
  /**
   * The column's own click action, repeated on each mark. The marks sit above the column's
   * click overlay (see the `z-10` below) so their hover tooltips keep working — without this
   * they would be dead zones in an otherwise clickable column.
   */
  onClick?: () => void;
  /** Called with a mark's turn when clicked. Takes precedence over `onClick` where set. */
  onTurnClick?: (turn: number) => void;
  /** Turn to mark as selected, so the reader can find it without hovering the swarm. */
  highlightTurn?: number;
}) {
  const { color, topPct, formatValue, onTurnClick, highlightTurn } = props;
  return (
    <>
      {spreadCoincident(props.dotMarks, topPct, props.plotHeightPx).map((o, i) => {
        // A mark acts on a turn only when it stands for exactly one: a pile reads "N turns",
        // so there is no single turn to seek to, and it keeps the column's own action.
        const turn = o.count === 1 ? o.turn : undefined;
        const onClick = turn !== undefined && onTurnClick ? () => onTurnClick(turn) : props.onClick;
        const selected = turn !== undefined && turn === highlightTurn;
        return (
          // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- pointer nicety only: keyboard activation runs through the column's own overlay button, which fires the same action
          <span
            key={i}
            // `z-10` keeps the dot above the column's full-size click overlay, so the dot's own
            // hover tooltip still fires. `hover:z-20` lifts the hovered dot AND its tooltip above
            // sibling dots — without it a dot placed later in the swarm paints over the tooltip
            // of an earlier one, which is most of them in a dense stack. A selected dot sits in
            // that raised layer at rest, so no neighbour paints over its ring.
            className={`group/dot absolute left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 hover:z-20 ${
              selected ? 'z-20' : 'z-10'
            } ${onClick === undefined ? '' : 'cursor-pointer'}`}
            style={{ top: `${topPct(o.value)}%`, marginLeft: `${o.dx}px` }}
            onClick={onClick}
          >
            {/* Hit target larger than the 8px mark, but no larger than the swarm's
                12px dot clearance — a wider one covers the neighbouring dot's own
                pixels and steals its hover and click. */}
            <span className="absolute -inset-1 rounded-full" />
            <span
              className={`absolute inset-0 rounded-full border group-hover/dot:bg-current ${
                selected ? 'bg-current' : 'bg-bg1'
              }`}
              style={{ borderColor: color, color }}
            />
            {/* Foreground ink, not the column's colour: the pile halo below is that colour at
                40% and means "many turns gathered here", not "this one". */}
            {selected && <span className="border-fg1 absolute -inset-1.5 rounded-full border" />}
            {o.count > 1 && (
              <>
                <span
                  className="absolute -inset-1 rounded-full border opacity-40"
                  style={{ borderColor: color }}
                />
                <span className="text-fg4 text-xxs absolute top-1/2 left-full ml-1.5 -translate-y-1/2 leading-none whitespace-nowrap">
                  ×{o.count.toLocaleString()}
                </span>
              </>
            )}
            <span className="bg-bg2 border-separator1 text-fg1 text-xxs pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded border px-1.5 py-1 leading-none whitespace-nowrap opacity-0 group-hover/dot:opacity-100">
              {o.count > 1
                ? `${o.count.toLocaleString()} turns · `
                : o.turn !== undefined
                  ? `turn ${o.turn} · `
                  : ''}
              {formatValue(o.value)}
            </span>
          </span>
        );
      })}

      {/* The collapsed outliers, above `DOT_MAX_N`. This stands for many turns where a
          dot stands for one, so it must not look like a dot: a halo ring around the
          same 8px circle reads as a cluster gathered at one point. It sits on
          `max` — the slowest of them, and the value its hover label names. */}
      {props.beyondCount > 0 && (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- pointer nicety only: keyboard activation runs through the column's own overlay button, which fires the same action
        <span
          className={`absolute left-1/2 z-10 size-2 -translate-x-1/2 -translate-y-1/2 ${
            props.onClick === undefined ? '' : 'cursor-pointer'
          }`}
          style={{ top: `${topPct(props.max)}%` }}
          onClick={props.onClick}
        >
          <span
            className="bg-bg1 absolute inset-0 rounded-full border"
            style={{ borderColor: color }}
          />
          <span
            className="absolute -inset-1 rounded-full border opacity-40"
            style={{ borderColor: color }}
          />
          {/* the halo always pairs with a visible count, like the identical-pile mark */}
          <span className="text-fg4 text-xxs absolute top-1/2 left-full ml-1.5 -translate-y-1/2 leading-none whitespace-nowrap">
            ×{props.beyondCount.toLocaleString()}
          </span>
        </span>
      )}
    </>
  );
}
