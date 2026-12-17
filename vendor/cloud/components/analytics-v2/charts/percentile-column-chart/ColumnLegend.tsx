'use client';

import { colorForTheme, type ChartTwoFaceColorName } from '@repo/bytes-core/colors/two-face-colors';
import { cn, ToggleTip } from '@repo/bytes-react';

/**
 * The footer row both legends draw into: the plot's own left gutter and right reserve, so a cell
 * lands under the lane it names. Exported for `ColumnGroupLegend`, which draws the same row.
 */
export function LegendRow(props: {
  /** Matches the plot's right-hand reserve so cells stay under their columns. */
  paddingRight: number;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-2 flex pl-14" style={{ paddingRight: props.paddingRight }}>
      {props.children}
    </div>
  );
}

/**
 * The chart's footer: one cell per column, aligned under its lane, so it is both
 * the x-axis (label + sample count) and the legend. Clicking a label hides or
 * shows its column, cmd/ctrl-click isolates it — the same interaction as the
 * other charts' legends, with a grayscale swatch and strikethrough hidden state.
 */
export function ColumnLegend(props: {
  columns: {
    key: string;
    label: string;
    colorName: ChartTwoFaceColorName;
    /** Optional explainer shown as a ⓘ toggle-tip next to the column label. */
    tip?: string;
    /** Sample count — the one fact no mark on the plot carries. */
    n: number;
    /**
     * What one sample is, when it is not a turn. A stage measured once per turn needs nothing
     * here; one measured per tool call, per request or per session must say so, since the count
     * is otherwise read as a turn count and compared with the others.
     */
    sampleNoun?: { one: string; many: string };
  }[];
  theme: 'light' | 'dark';
  hiddenKeys: ReadonlySet<string>;
  onToggle: (key: string, isolate: boolean) => void;
  /** Matches the plot's right-hand reserve so cells stay under their columns. */
  paddingRight: number;
}) {
  return (
    <LegendRow paddingRight={props.paddingRight}>
      {props.columns.map((column) => {
        const hidden = props.hiddenKeys.has(column.key);
        return (
          <div
            key={column.key}
            className="text-fg2 flex flex-1 flex-col items-center justify-center gap-0.5 text-xs"
          >
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => props.onToggle(column.key, e.metaKey || e.ctrlKey)}
                className="group flex cursor-pointer items-center gap-1.5 select-none"
              >
                <span
                  className={cn('rounded-px inline-block size-1.5', hidden && 'bg-fg4')}
                  style={
                    hidden
                      ? undefined
                      : { backgroundColor: colorForTheme(column.colorName, props.theme) }
                  }
                />
                <span
                  className={
                    hidden ? 'text-fg4 line-through' : 'group-hover:text-fg1 transition-colors'
                  }
                >
                  {column.label}
                </span>
              </button>
              {column.tip && <ToggleTip>{column.tip}</ToggleTip>}
            </div>
            <span className="text-fg4 text-xxs">
              {column.n.toLocaleString()} {sampleNoun(column.n, column.sampleNoun)}
            </span>
          </div>
        );
      })}
    </LegendRow>
  );
}

/** A turn unless the column says otherwise — most stages are measured once per turn. */
function sampleNoun(n: number, noun: { one: string; many: string } | undefined): string {
  const { one, many } = noun ?? { one: 'turn', many: 'turns' };
  return n === 1 ? one : many;
}
