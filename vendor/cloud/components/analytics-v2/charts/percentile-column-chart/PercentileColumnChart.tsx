'use client';

import { Fragment, useState } from 'react';
import { colorForTheme, type ChartTwoFaceColorName } from '@repo/bytes-core/colors/two-face-colors';
import { cn, createSquareDotMaskUrl, useTheme } from '@repo/bytes-react';
import { useMeasure } from 'react-use';

import { AnalyticsUnit_Type } from '@/gen/proto/cloud_analytics_pb';
import { readableNumber } from '@/lib/readable-values/readable-numbers';
import { buildColumnLabels, type LabelMode } from './column-labels';
import { ColumnGroupLegend } from './ColumnGroupLegend';
import { ColumnLegend } from './ColumnLegend';
import { OutlierDots } from './OutlierDots';
import { boxPlotDomain, logTicks, medianOf, type BoxSummary } from './percentile-box-stats';
import { collapsePiles, declutterLabels } from './percentile-label-layout';

// Same 1px-dot / 3px-tile motif as the histogram bars, applied as a CSS mask so
// the percentile fill reads as the shared chart texture.
const DOT_MASK = createSquareDotMaskUrl();

/** Plot height when the caller does not pass one — exported so loading masks reserve the same. */
export const PERCENTILE_CHART_DEFAULT_HEIGHT_PX = 460;

/**
 * The height this chart draws at inside a dashboard tile: 80% of the default, since a column per
 * stage carries less vertical detail than a per-turn plot and the pages that seat it are long.
 * Shared by the agent dashboards and the session metrics panel so one tile is not taller than the
 * other for the same chart. The stage labels draw in a footer below this, so the tile runs taller
 * than the number — this is the plot, not the tile.
 */
export const PERCENTILE_CHART_PANEL_HEIGHT_PX = Math.round(
  PERCENTILE_CHART_DEFAULT_HEIGHT_PX * 0.8,
);

/**
 * One metric's distribution. This is {@link BoxSummary} plus identity — build it
 * with `summarizeLatencyBox` so the sample-count rules live in one place.
 */
export interface PercentileColumn extends BoxSummary {
  key: string;
  label: string;
  colorName: ChartTwoFaceColorName;
  /** Optional explainer shown as a ⓘ toggle-tip next to the column label. */
  tip?: string;
  /** What one sample is, when the footer's count is not a count of turns. */
  sampleNoun?: { one: string; many: string };
}

/**
 * Vertical room one side label needs, in px: `text-xxs` (0.63rem) with `leading-none` plus the
 * label's `py-0.5`, measuring ~14px, rounded up for headroom. Label positions are percentages of
 * the plot, so the declutter gap is derived from this and the actual plot height rather than being
 * a hardcoded percentage — a fixed percentage silently stops clearing the label once a caller
 * passes a shorter `height` (4% of 300px is only 12px).
 */
const LABEL_HEIGHT_PX = 18;

/** Left axis gutter — matches the `left-14`/`pl-14` classes below. */
const AXIS_WIDTH_PX = 56;
/** Right padding in side-label mode, sized so the last column's labels stay inside the panel. */
const SIDE_LABEL_RESERVE_PX = 96;
/**
 * Minimum column cell width for beside-the-column labels: the 44px label offset plus a ~100px
 * label must clear the next column's fill (which starts 40px before its center). Measured, not a
 * CSS breakpoint, because the requirement scales with how many columns the caller passes.
 */
const MIN_SIDE_LABEL_CELL_PX = 200;
/**
 * Minimum cell width for on-column cap labels, the fallback when side labels won't fit. A cap is
 * centred on its column, so two neighbours collide once the cell drops below roughly one label
 * width (~105px for `median 1,234 ms`) plus breathing room. Below this the column shows no rest
 * label at all — the collisions in a five-column panel at phone width are worse than the missing
 * numbers, and hover still names every mark.
 */
const MIN_CAP_LABEL_CELL_PX = 150;

/** The box's own width; every other mark is expressed relative to it. */
const BOX_W = 'w-3/5 max-w-20';
/**
 * Tail lines narrow with depth — the letter-value plot's "less data out here",
 * spent as width rather than fill, so a level can never be mistaken for a box
 * edge. Indexed by position in the column's ascending `tail`.
 */
const TAIL_W = ['w-[42%] max-w-14', 'w-[31%] max-w-10', 'w-[21%] max-w-7'] as const;
/** Whisker caps, narrower still and in neutral ink. */
const CAP_W = 'w-[27%] max-w-8';
/**
 * Applied to a mark or label that has no persistent presence: invisible at rest, cross-faded in
 * by `group-hover/col`. This is the "hide until labelled" half of the chart's contract — every
 * mark wearing this class relies on the hover state to earn its label.
 */
const HOVER_FADE = 'opacity-0 transition-opacity group-hover/col:opacity-100';
/** The inverse: a rest-only affordance that yields to the hover label set. */
const CAP_FADE = 'transition-opacity group-hover/col:opacity-0';
/**
 * A `cap` mode rest label — centred on the column rather than beside it. `bg-bg1` so the
 * median's chip stays legible over the box's dot texture.
 */
const CAP_LABEL =
  'text-fg4 text-xxs bg-bg1 absolute left-1/2 -translate-x-1/2 rounded px-1 py-0.5 leading-none whitespace-nowrap';

/**
 * One metric's box-and-tail column.
 *
 * Contract: a tail line renders at rest only if it is labelled at rest. The box (fill,
 * p25/p75 edges) and the grey whiskers/caps are exempt — they're standard box-plot
 * furniture, recognisable by form alone, so they stay visible unlabelled. The median
 * rule is exempt too, whether or not there's a box around it: furniture when there is
 * one, and the column's one positional fact when there isn't (a tail-only column has a
 * median with no quartiles). The tail lines are this chart's own invention and
 * unreadable without a name, so they follow the rule strictly.
 *
 * What "labelled at rest" means depends on the measured {@link LabelMode}:
 *
 * | mode   | at rest                                          | tail lines at rest |
 * |--------|--------------------------------------------------|--------------------|
 * | `side` | every primary label beside its mark              | all earned levels  |
 * | `cap`  | deepest tail above its line, median on its rule   | deepest only       |
 * | `none` | nothing                                          | none               |
 *
 * Hovering any column reveals every mark and places the full label set beside the marks
 * in one {@link declutterLabels} pass. In `cap` mode the two caps cross-fade out as that
 * set fades in, so a hovered column reads the same way in every mode.
 *
 * Below `BOX_MIN_N` there is no box and the dots are the whole distribution; like every
 * other dot they carry their own tooltips (`turn N · value`), keeping the name on the
 * mark itself rather than in a gutter list the reader has to map back to the swarm.
 * Above `DOT_MAX_N` they collapse into one haloed mark on the slowest of them, drawn
 * differently because it stands for many turns rather than one.
 */
function Column(props: {
  column: PercentileColumn;
  color: string;
  theme: 'light' | 'dark';
  topPct: (v: number) => number;
  formatValue: (v: number) => string;
  isLast: boolean;
  inRightHalf: boolean;
  labelMode: LabelMode;
  labelGapPct: number;
  /** Plot height in px — `spreadCoincident` converts % gaps back into pixels. */
  plotHeightPx: number;
  /** Bottom and top of the domain; observations beyond either edge pin to the plot edge. */
  domainLo: number;
  domainHi: number;
  /** True while a sibling column is hovered — this one fades back to yield focus. */
  dimmed: boolean;
  onHoverChange: (hovering: boolean) => void;
  /** Set when the column is a click target — drives the click affordance. */
  onClick?: () => void;
  /** Accessible name for the click overlay button. */
  clickAriaLabel?: string;
  /** Called with a dot's turn when that dot is clicked — see {@link OutlierDots}. */
  onTurnClick?: (turn: number) => void;
  /** Turn whose dot reads as selected in this column. */
  highlightTurn?: number;
}) {
  const { column, color, topPct, formatValue } = props;
  const { quartiles, band, whiskers, tail, outliers, beyondCount } = column;
  // Dot opacity matches the histogram (DOT_OPACITY / DOT_OPACITY_HOVER); driven
  // by class (not inline) so `group-hover` can brighten it.
  const dotFill =
    props.theme === 'dark' ? 'opacity-[0.55] group-hover/col:opacity-[0.75]' : 'opacity-100';
  // Tint painted under the dots while the column is hovered, same as the histogram's hovered
  // bar — the dot-opacity bump alone gives no feedback in light mode, where the dots already
  // render at full opacity.
  const hoverTint = `color-mix(in srgb, ${color}, ${colorForTheme('bg1', props.theme)} 60%)`;
  const hoverTintFill = 'opacity-0 transition-opacity group-hover/col:opacity-100';

  const deepestTail = tail[tail.length - 1] ?? band?.hi;
  const median = medianOf(column);
  const mean = column.mean ?? 0;
  /**
   * The `×` renders only when there's a mark for it to sit among — a box or, for a
   * tail-only column, the median rule — and the mean lands on the axis.
   *
   * When a box and whiskers exist, the domain follows them rather than the extremes,
   * so a bimodal column's mean is routinely off-scale: the reported session averages
   * 6,494 ms against a domain topping out at 1,260 ms. `topPct` would clamp it to the
   * plot edge, where it collides with the pinned outlier dots and sits at a height
   * that means 1,260 ms while its label reads 6,494 ms. Drawing a mark at a position
   * its own value contradicts is the interpolated-p90 defect wearing a different hat,
   * and the mean of a bimodal sample is the least useful number on the chart anyway.
   */
  const meanOnScale =
    median !== undefined &&
    column.mean !== undefined &&
    mean >= props.domainLo &&
    mean <= props.domainHi;
  // Exactly-equal observations are one fact with a multiplicity, not a chain of
  // dots: a pile of identical timeouts collapses into a single counted mark
  // wearing the same halo as the beyond-count mark — the chart's one symbol for
  // "many turns gathered here".
  const dotMarks = collapsePiles(outliers);

  // The full label set (see `buildColumnLabels` for what gets named and why),
  // placed in ONE declutter pass: the rest labels' `y` never changes when the
  // hover set joins them — only their opacity does. Placing the rest and hover
  // sets separately would give the rest labels a different `y` in each state
  // and jump when hover starts.
  const placed = declutterLabels(
    buildColumnLabels({ column, topPct, meanOnScale }),
    props.labelGapPct,
  );

  // Edge avoidance carried over from the removed hover card: the last column
  // (whichever mode) and, in narrow mode, right-half columns must open their
  // hover labels leftward so they never clip the panel.
  const labelsOpenLeft = props.isLast || (props.labelMode !== 'side' && props.inRightHalf);

  return (
    // Hovering one column dims its siblings (see the chart's `hoveredKey`), so the
    // hovered column's marks and freshly-revealed labels are the only saturated ink.
    <div
      className={`group/col relative min-w-0 flex-1 transition-opacity hover:z-10 ${
        props.dimmed ? 'opacity-40' : ''
      } ${props.onClick === undefined ? '' : 'cursor-pointer'}`}
      onMouseEnter={() => props.onHoverChange(true)}
      onMouseLeave={() => props.onHoverChange(false)}
    >
      {/* whiskers reach the last observation inside the fence; neutral ink so
          eight horizontal marks in one column stay separable */}
      {quartiles && whiskers && (
        <>
          <span
            className="bg-fg3 absolute left-1/2 w-px -translate-x-1/2"
            style={{
              top: `${topPct(whiskers.hi)}%`,
              height: `${Math.max(topPct(quartiles.p75) - topPct(whiskers.hi), 0)}%`,
            }}
          />
          <span
            className="bg-fg3 absolute left-1/2 w-px -translate-x-1/2"
            style={{
              top: `${topPct(quartiles.p25)}%`,
              height: `${Math.max(topPct(whiskers.lo) - topPct(quartiles.p25), 0)}%`,
            }}
          />
          <span
            className={`bg-fg3 absolute left-1/2 h-px -translate-x-1/2 -translate-y-1/2 ${CAP_W}`}
            style={{ top: `${topPct(whiskers.hi)}%` }}
          />
          <span
            className={`bg-fg3 absolute left-1/2 h-px -translate-x-1/2 -translate-y-1/2 ${CAP_W}`}
            style={{ top: `${topPct(whiskers.lo)}%` }}
          />
        </>
      )}

      {/* the box: p25–p75 in the shared dot-matrix texture */}
      {quartiles && (
        <>
          <span
            className={`absolute left-1/2 -translate-x-1/2 ${BOX_W} ${hoverTintFill}`}
            style={{
              top: `${topPct(quartiles.p75)}%`,
              height: `${Math.max(topPct(quartiles.p25) - topPct(quartiles.p75), 0.4)}%`,
              background: hoverTint,
            }}
          />
          <span
            className={`absolute left-1/2 -translate-x-1/2 transition-opacity ${BOX_W} ${dotFill}`}
            style={{
              top: `${topPct(quartiles.p75)}%`,
              height: `${Math.max(topPct(quartiles.p25) - topPct(quartiles.p75), 0.4)}%`,
              background: color,
              maskImage: DOT_MASK,
              WebkitMaskImage: DOT_MASK,
            }}
          />
          {[
            { edge: 'p75', value: quartiles.p75 },
            { edge: 'p25', value: quartiles.p25 },
          ].map(({ edge, value }) => (
            <span
              key={edge}
              className={`absolute left-1/2 h-px -translate-x-1/2 -translate-y-1/2 ${BOX_W}`}
              style={{ top: `${topPct(value)}%`, background: color }}
            />
          ))}
        </>
      )}

      {/* the band: the box's stand-in for a summary column — p95–p99 in the same
          fill, with a stem reaching from the median to the slowest sample's dot */}
      {band && (
        <>
          <span
            className="bg-fg3 absolute left-1/2 w-px -translate-x-1/2"
            style={{
              top: `${topPct(column.max)}%`,
              height: `${Math.max(topPct(medianOf(column) ?? band.lo.value) - topPct(column.max), 0)}%`,
            }}
          />
          <span
            className={`absolute left-1/2 -translate-x-1/2 ${BOX_W} ${hoverTintFill}`}
            style={{
              top: `${topPct(band.hi.value)}%`,
              height: `${Math.max(topPct(band.lo.value) - topPct(band.hi.value), 0.4)}%`,
              background: hoverTint,
            }}
          />
          <span
            className={`absolute left-1/2 -translate-x-1/2 transition-opacity ${BOX_W} ${dotFill}`}
            style={{
              top: `${topPct(band.hi.value)}%`,
              height: `${Math.max(topPct(band.lo.value) - topPct(band.hi.value), 0.4)}%`,
              background: color,
              maskImage: DOT_MASK,
              WebkitMaskImage: DOT_MASK,
            }}
          />
          {[band.hi, band.lo].map((edge) => (
            <span
              key={edge.label}
              className={`absolute left-1/2 h-px -translate-x-1/2 -translate-y-1/2 ${BOX_W}`}
              style={{ top: `${topPct(edge.value)}%`, background: color }}
            />
          ))}
        </>
      )}

      {/* the median: box furniture when there is a box, and the column's one
          positional fact when there isn't (a METRIC_SUMMARY has p50 but no
          quartiles) */}
      {median !== undefined && (
        <span
          className={`absolute left-1/2 h-0.5 -translate-x-1/2 -translate-y-1/2 ${BOX_W}`}
          style={{ top: `${topPct(median)}%`, background: color }}
        />
      )}

      {/* tail levels, narrowing with depth. A level renders at rest exactly when
          its label does: all of them in `side` mode, the deepest alone in `cap`
          mode, none in `none` mode. The rest fade in on hover with their labels. */}
      {tail.map((t, i) => {
        const labelledAtRest =
          props.labelMode === 'side' || (props.labelMode === 'cap' && i === tail.length - 1);
        return (
          <span
            key={t.label}
            className={`absolute left-1/2 h-px -translate-x-1/2 -translate-y-1/2 ${
              TAIL_W[i] ?? TAIL_W[TAIL_W.length - 1]
            } ${labelledAtRest ? '' : HOVER_FADE}`}
            style={{ top: `${topPct(t.value)}%`, background: color }}
          />
        );
      })}

      {/* mean — see `meanOnScale` for why it can be absent */}
      {meanOnScale && (
        <span
          className="text-fg1 text-xxs absolute left-1/2 -translate-x-1/2 -translate-y-1/2 leading-none"
          style={{ top: `${topPct(mean)}%` }}
        >
          ×
        </span>
      )}

      {/* out-of-fence observations — dots, counted piles and the beyond-count
          mark; see {@link OutlierDots} for the encoding rules */}
      <OutlierDots
        dotMarks={dotMarks}
        beyondCount={beyondCount}
        max={column.max}
        color={color}
        topPct={topPct}
        formatValue={formatValue}
        plotHeightPx={props.plotHeightPx}
        onClick={props.onClick}
        onTurnClick={props.onTurnClick}
        highlightTurn={props.highlightTurn}
      />

      {/* every mark's label: in `side` mode the primary labels are opaque at
          rest and fixed to the right, relying on `SIDE_LABEL_RESERVE_PX` (in
          `cap`/`none` mode the rest labels are caps, not side labels);
          everything else fades in on hover only, opening leftward on the last
          column (and, in narrow mode, right-half columns) so it never clips
          the panel — the removed hover card's own edge-avoidance rule. */}
      {placed.map((l) => {
        const rest = props.labelMode === 'side' && l.primary === true;
        const openLeft = !rest && labelsOpenLeft;
        const displaced = Math.abs(l.y - l.target) > props.labelGapPct / 2;
        return (
          <Fragment key={l.label}>
            {displaced && (
              <span
                className={`bg-fg4 absolute w-px ${rest ? '' : HOVER_FADE} ${
                  openLeft ? 'right-1/2 mr-10.5' : 'left-1/2 ml-10.5'
                }`}
                style={{
                  top: `${Math.min(l.y, l.target)}%`,
                  height: `${Math.abs(l.y - l.target)}%`,
                }}
              />
            )}
            <span
              className={`text-fg4 text-xxs bg-bg1 absolute -translate-y-1/2 rounded px-1 py-0.5 leading-none whitespace-nowrap ${
                rest ? '' : HOVER_FADE
              } ${openLeft ? 'right-1/2 mr-11' : 'left-1/2 ml-11'}`}
              style={{ top: `${l.y}%` }}
            >
              {l.label} <span className="text-fg2">{formatValue(l.value)}</span>
            </span>
          </Fragment>
        );
      })}

      {/* `cap` mode's two rest labels. No gutter for side labels here, so the
          deepest tail sits above its line and the median on its rule, centred on
          the column. Both fade OUT as the full side-label set fades in, so a
          hovered column reads identically in every mode and no value is ever
          named twice at once. */}
      {props.labelMode === 'cap' && (
        <>
          {deepestTail && (
            <span
              className={`${CAP_LABEL} -mt-1.5 -translate-y-full ${CAP_FADE}`}
              style={{ top: `${topPct(deepestTail.value)}%` }}
            >
              {deepestTail.label} <span className="text-fg2">{formatValue(deepestTail.value)}</span>
            </span>
          )}
          {median !== undefined && (
            <span
              className={`${CAP_LABEL} mt-1.5 ${CAP_FADE}`}
              style={{ top: `${topPct(median)}%` }}
            >
              median <span className="text-fg2">{formatValue(median)}</span>
            </span>
          )}
        </>
      )}

      {/* A real button, not the wrapper's own role: the wrapper's `aria-label` would
          repeat the footer legend's button, which names the same stage and makes
          `getByRole('button', { name })` ambiguous. Sized to cover every mark so the
          whole column is clickable; transparent, so it changes nothing visually.
          Pointer events still reach the wrapper's `onMouseEnter`/`onMouseLeave` — a
          button is a descendant, and entering a descendant counts as entering its
          ancestor. */}
      {props.onClick !== undefined && (
        <button
          type="button"
          onClick={props.onClick}
          aria-label={props.clickAriaLabel}
          className={cn(
            'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 absolute inset-0',
            'cursor-pointer rounded focus-visible:ring-1 focus-visible:ring-offset-2',
            'focus-visible:outline-hidden',
          )}
        />
      )}
    </div>
  );
}

/**
 * Tukey box plots on a shared LOG axis — one column per metric, so metrics with different
 * magnitudes stay directly comparable. A column built from raw samples draws the p25–p75 box
 * with a median rule, whiskers to the most extreme in-fence observations, tapering p90/p95/p99
 * tail lines once the sample earns them, and individual dots for out-of-fence observations (a
 * count instead, above `DOT_MAX_N`); one built from server-side percentiles has no quartiles, so
 * it draws a p95–p99 band in the box's fill, the median rule below it, and the slowest sample as
 * a dot on a stem reaching up from the median. Either way, never an
 * interpolated value — every mark on the plot is a latency some turn actually produced. The
 * domain is padded ~½ step each side so columns don't touch the plot edges.
 *
 * How much each column says at rest degrades with measured width across three {@link LabelMode}
 * tiers — every primary label beside its mark, then two stacked caps, then nothing — so labels
 * never collide with a neighbouring column. See {@link Column} for the full contract. Hovering
 * reveals every mark with its own label in place, so nothing needs a separate readout card —
 * and dims the other columns, so the one under the cursor holds the eye in a dense panel. The
 * footer carries the one fact no mark does: the column's sample count.
 *
 * The footer labels double as a legend, with the same interaction as the other charts': clicking
 * one hides or shows its column, cmd/ctrl-click isolates it (again to restore all). The log
 * domain refits to the visible columns, so hiding a slow stage re-spends the axis on the rest. A
 * hidden column keeps its lane — the footer is also the x-axis, so every label must stay under
 * its own column.
 *
 * `onColumnClick`, when set, makes the plot area of each column a click target of its own — a
 * separate one from the footer's show/hide legend, which keeps its own behavior either way.
 */
export function PercentileColumnChart(props: {
  columns: PercentileColumn[];
  /**
   * Unit of every column's values — formatted via the shared `readableNumber`, like the other
   * charts.
   */
  unit?: AnalyticsUnit_Type;
  height?: number;
  /** Makes each column clickable — called with the column's `key`. */
  onColumnClick?: (columnKey: string) => void;
  /**
   * Accessible name for a column's click target, from the column's label. Set it with
   * `onColumnClick`, and name the action ("Open X for …"): the bare label already names the
   * footer legend's show/hide button, and two buttons must not share a name.
   */
  columnClickLabel?: (columnLabel: string) => string;
  /**
   * Makes each dot that names a single turn a click target of its own, called with that turn.
   * Independent of `onColumnClick`: a dot knows which turn it is, a column does not.
   */
  onTurnClick?: (turn: number) => void;
  /** Turn to mark as selected wherever it has a dot — its column need not be hovered. */
  highlightTurn?: number;
  /**
   * Replaces the per-column footer with one cell per group, each spanning an equal share of the
   * lanes — for columns that come in groups of the same subject, like a before/after pair per
   * stage. `columns.length` must divide evenly by the group count or the cells stop landing under
   * their lanes. Takes the per-column show/hide toggle with it; see `ColumnGroupLegend`.
   */
  footerGroups?: React.ComponentProps<typeof ColumnGroupLegend>['groups'];
}) {
  const { onColumnClick, columnClickLabel, onTurnClick, highlightTurn } = props;
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === 'light' ? 'light' : 'dark';
  const unit = props.unit;
  const formatValue = (v: number) =>
    readableNumber(v, { unit, formatOptions: { unitDisplay: 'short' } });
  // Gridline ticks only: the shared ms formatting is always standard notation ("200,000 ms"),
  // which wraps in the 56px axis gutter. Ticks compact the count ("200K ms") instead; column
  // readings keep the exact form via `formatValue`.
  const formatTick = (v: number) =>
    unit === AnalyticsUnit_Type.Milliseconds ? `${readableNumber(v)} ms` : formatValue(v);

  // Side labels need per-column gutter room that depends on how many columns
  // there are, so the mode is measured rather than a CSS breakpoint. Before the
  // first measurement (width 0) the chart shows no rest labels — the safe mode.
  const [containerRef, { width }] = useMeasure<HTMLDivElement>();

  // Columns toggled off via their footer label.
  const [hiddenKeys, setHiddenKeys] = useState<ReadonlySet<string>>(new Set());
  // The column under the cursor; every other column dims while it is set.
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  if (props.columns.length === 0) return null;

  const isHidden = (key: string) => hiddenKeys.has(key);
  const visibleColumns = props.columns.filter((c) => !isHidden(c.key));
  const toggleColumn = (key: string, isolate: boolean) => {
    setHiddenKeys((prev) => {
      if (isolate) {
        // cmd/ctrl-click: show only this column; if it is already the only one
        // visible, restore all — the other charts' legend behaviour.
        const alreadyIsolated = !prev.has(key) && prev.size === props.columns.length - 1;
        if (alreadyIsolated) return new Set();
        return new Set(props.columns.filter((c) => c.key !== key).map((c) => c.key));
      }
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Side labels claim a right-hand reserve that cap labels don't, so each tier is
  // measured against the cell width it would actually get.
  const sideLabels =
    (width - AXIS_WIDTH_PX - SIDE_LABEL_RESERVE_PX) / props.columns.length >=
    MIN_SIDE_LABEL_CELL_PX;
  // The plot's right-hand reserve, shared with both legends so their cells stay under the lanes.
  const sideLabelReserve = sideLabels ? SIDE_LABEL_RESERVE_PX : 0;
  const labelMode: LabelMode = sideLabels
    ? 'side'
    : (width - AXIS_WIDTH_PX) / props.columns.length >= MIN_CAP_LABEL_CELL_PX
      ? 'cap'
      : 'none';

  // Label positions are percentages of the plot, so convert the label's px
  // height into this plot's own scale.
  const height = props.height ?? PERCENTILE_CHART_DEFAULT_HEIGHT_PX;
  const labelGapPct = (LABEL_HEIGHT_PX / height) * 100;

  // The domain follows the visible columns, so hiding a slow stage (usually
  // E2E) re-spends the axis on the remaining ones. With everything toggled off
  // there is nothing to fit — keep the all-columns domain rather than
  // collapsing the axis to the MIN_MS fallback.
  const { lo, hi } = boxPlotDomain(visibleColumns.length > 0 ? visibleColumns : props.columns);
  const domainLo = lo / 1.4;
  const domainHi = hi * 1.4;
  const logLo = Math.log10(domainLo);
  const logSpan = Math.log10(domainHi) - logLo;
  // % from the TOP of the plot (0% = high value, 100% = low).
  const topPct = (v: number) => {
    const c = Math.min(Math.max(v, domainLo), domainHi);
    return (1 - (Math.log10(c) - logLo) / logSpan) * 100;
  };

  return (
    <div ref={containerRef}>
      <div className="relative" style={{ height }}>
        {/* unlabeled baseline framing the plot's bottom edge — NOT a zero line
            (zero is unreachable on a log axis), just visual grounding */}
        <span className="border-separator1 absolute right-0 bottom-0 left-14 border-t" />
        {logTicks(domainLo, domainHi).map((t) => (
          <div
            key={t}
            className="absolute inset-x-0 flex items-center"
            style={{ top: `${topPct(t)}%` }}
          >
            <span className="text-fg4 text-xxs w-14 shrink-0 pr-1 text-right leading-none">
              {formatTick(t)}
            </span>
            <span className="border-separator1 flex-1 border-t" />
          </div>
        ))}
        {/* the reserve keeps the last column's side labels inside the panel;
            dropped in narrow mode, which has no rest labels to reserve room for */}
        <div
          className="absolute inset-y-0 right-0 left-14 flex"
          style={{ paddingRight: sideLabelReserve }}
        >
          {props.columns.map((column, i) =>
            isHidden(column.key) ? (
              // A hidden column keeps its lane so the footer labels stay under
              // their columns; it just draws nothing.
              <div key={column.key} className="min-w-0 flex-1" />
            ) : (
              <Column
                key={column.key}
                column={column}
                color={colorForTheme(column.colorName, theme)}
                theme={theme}
                topPct={topPct}
                formatValue={formatValue}
                isLast={i === props.columns.length - 1}
                inRightHalf={i >= props.columns.length / 2}
                labelMode={labelMode}
                labelGapPct={labelGapPct}
                plotHeightPx={height}
                domainLo={domainLo}
                domainHi={domainHi}
                dimmed={hoveredKey !== null && hoveredKey !== column.key}
                onHoverChange={(hovering) => setHoveredKey(hovering ? column.key : null)}
                onClick={onColumnClick && (() => onColumnClick(column.key))}
                clickAriaLabel={(columnClickLabel ?? ((label) => label))(column.label)}
                onTurnClick={onTurnClick}
                highlightTurn={highlightTurn}
              />
            ),
          )}
        </div>
      </div>
      {props.footerGroups === undefined ? (
        <ColumnLegend
          columns={props.columns}
          theme={theme}
          hiddenKeys={hiddenKeys}
          onToggle={toggleColumn}
          paddingRight={sideLabelReserve}
        />
      ) : (
        <ColumnGroupLegend groups={props.footerGroups} paddingRight={sideLabelReserve} />
      )}
    </div>
  );
}
