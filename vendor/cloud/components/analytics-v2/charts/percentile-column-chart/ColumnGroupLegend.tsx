'use client';

import { ToggleTip } from '@repo/bytes-react';

import { LegendRow } from './ColumnLegend';

/**
 * The chart's footer when its columns come in groups: one cell per group rather than per column,
 * each spanning an equal share of the lanes. For a chart whose columns are pairs of the same
 * subject — the comparison drawer's before/after per stage — where one name and one reading belong
 * to the pair, and colour names the side instead of the subject.
 *
 * Groups must be equal in size for the cells to land under their lanes, which is why the count is
 * the caller's to get right. No show/hide toggle: hiding one column of a pair would leave the
 * other reading as a change nothing measured, and hiding both is what a legend of sides is for.
 */
export function ColumnGroupLegend(props: {
  groups: {
    key: string;
    label: string;
    /** Optional explainer shown as a ⓘ toggle-tip next to the group label. */
    tip?: string;
    /** The group's own reading — the figures no mark on the plot carries. */
    content?: React.ReactNode;
  }[];
  /** Matches the plot's right-hand reserve so cells stay under their columns. */
  paddingRight: number;
}) {
  return (
    <LegendRow paddingRight={props.paddingRight}>
      {props.groups.map((group, index) => (
        <div
          key={group.key}
          className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 text-center ${
            // A rule between groups, so a pair reads as one subject rather than two loose columns.
            index > 0 ? 'border-separator1 border-l' : ''
          }`}
        >
          <div className="flex items-center gap-1">
            <span className="text-fg1 truncate text-xs">{group.label}</span>
            {group.tip && <ToggleTip>{group.tip}</ToggleTip>}
          </div>
          {group.content}
        </div>
      ))}
    </LegendRow>
  );
}
