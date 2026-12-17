/**
 * Vertical label de-overlap for {@link PercentileColumnChart}'s persistent side labels. Each label
 * carries its own value text (e.g. `p50 1,021 ms`), so when a column's percentiles cluster tightly
 * it's fine to nudge a label a few percent off its exact tick — no precision is lost — as long as
 * no two labels ever overlap.
 */

/** A label at its ideal vertical position (% from the top of the plot). */
export interface LabelTarget {
  label: string;
  value: number;
  /** Desired position, in % from the top of the plot (0 = top, 100 = bottom). */
  target: number;
}

/**
 * A label at its resolved, non-overlapping vertical position. `target` is preserved so
 * callers can tell how far the label moved, along with any other fields they attached —
 * the chart hangs a React key on each entry, since two labels can legitimately carry the
 * same text (four turns of 100 ms produce four `100 ms` labels).
 */
export type PlacedLabel<T extends LabelTarget = LabelTarget> = T & {
  /** Resolved position, in % from the top of the plot. */
  y: number;
};

/**
 * Spread `labels` so no two sit closer than `gap` (% of plot height), keeping each as near its
 * `target` as possible and preserving top-to-bottom order.
 *
 * Colliding labels are merged into a block laid out at a constant `gap` spacing and centered on its
 * members' mean target; a merge can cascade into the block above, which resolves to a globally
 * non-overlapping stack that hugs the cluster instead of drifting toward one edge. Each block is
 * finally clamped into `[lo, hi]`. With the chart's handful of labels the stack always fits, so no
 * label is ever dropped — the hover readout remains the complete fallback.
 */
export function declutterLabels<T extends LabelTarget>(
  labels: T[],
  gap: number,
  lo = 0,
  hi = 100,
): PlacedLabel<T>[] {
  const sorted = [...labels].sort((a, b) => a.target - b.target);

  // Each block tracks its members (in order) and the sum of their targets; the
  // block's ideal start is mean(target) - gap*(n-1)/2 so it stays centered.
  interface Block {
    items: T[];
    targetSum: number;
  }
  const startOf = (b: Block) => b.targetSum / b.items.length - (gap * (b.items.length - 1)) / 2;

  const blocks: Block[] = [];
  for (const item of sorted) {
    let block: Block = { items: [item], targetSum: item.target };
    // Merge with the block above while they'd overlap; merging can push the new
    // block up into the one before it, so keep collapsing until it settles.
    while (blocks.length > 0) {
      const prev = blocks[blocks.length - 1]!;
      const prevEnd = startOf(prev) + gap * (prev.items.length - 1);
      if (prevEnd + gap > startOf(block)) {
        block = {
          items: [...prev.items, ...block.items],
          targetSum: prev.targetSum + block.targetSum,
        };
        blocks.pop();
      } else {
        break;
      }
    }
    blocks.push(block);
  }

  const placed: PlacedLabel<T>[] = [];
  for (const block of blocks) {
    const n = block.items.length;
    // Clamp the block into the plot; with few labels this never collides with a
    // neighboring block (they're already > gap apart before clamping).
    const start = Math.max(lo, Math.min(startOf(block), hi - gap * (n - 1)));
    block.items.forEach((it, i) => {
      placed.push({ ...it, y: start + i * gap });
    });
  }
  return placed;
}

/**
 * A run of exactly-equal marks this long collapses into one counted mark. Identical
 * values are one fact with a multiplicity — a provider timing out at its configured
 * bound produces dozens of them — and a beeswarm of interchangeable dots at one y
 * reads as a smear, not a count. Below this, a couple of side-by-side dots are still
 * individually countable and hoverable, so they stay dots.
 */
export const PILE_MIN_N = 4;

/**
 * Collapse runs of exactly-equal values into one mark carrying a `count`; everything
 * else passes through with `count: 1`. A collapsed mark keeps the FIRST member's other
 * fields (e.g. `turn`) — the caller must ignore them when `count > 1`, since one turn
 * cannot stand for the pile.
 *
 * Only exact equality collapses: near-equal values are genuine spread, which the
 * beeswarm in {@link spreadCoincident} lays out instead.
 *
 * @param marks ordered by `value` ascending, so equal values are adjacent.
 */
export function collapsePiles<T extends { value: number }>(
  marks: T[],
  minCount = PILE_MIN_N,
): (T & { count: number })[] {
  const runs: T[][] = [];
  for (const m of marks) {
    const run = runs[runs.length - 1];
    if (run && run[0]!.value === m.value) run.push(m);
    else runs.push([m]);
  }
  return runs.flatMap((run) =>
    run.length >= minCount
      ? [{ ...run[0]!, count: run.length }]
      : run.map((m) => ({ ...m, count: 1 })),
  );
}

/**
 * Minimum centre-to-centre distance, in px, before two dots read as one mark. Sized so an 8px dot
 * keeps a visible gap from its neighbour AND its own pixels stay outside the neighbour's 16px hit
 * target — closer than that, hovering or clicking a dot in the middle of a run hits the dot placed
 * after it instead.
 */
const DOT_CLEARANCE_PX = 12;
/** Horizontal candidate grid for the beeswarm sweep, in px. */
const SWEEP_STEP_PX = 3;

/**
 * Beeswarm layout for marks that would overlap: each keeps its exact y (the
 * value axis is never distorted) and takes the smallest horizontal offset —
 * alternating right/left — that clears every dot already placed. Dots hug the
 * column's centre line and spread only as far as crowding forces them to.
 *
 * The outlier dots carry no persistent label, so two turns a few pixels apart
 * would otherwise render as a single dot whose hover only reports one of them.
 * An earlier version fanned a near-coincident run monotonically left-to-right
 * instead, which correlated the offset with the value and drew a diagonal
 * "trend" that was pure layout artifact. The offset is deterministic (marks
 * place in ascending value order and the candidate walk is fixed) so the same
 * data always draws the same picture.
 *
 * A pile of `k` *exactly equal* samples — the shape a provider timeout
 * produces, since a stuck call times out at the same configured duration every
 * time — is common enough that the sweep can't be left uncapped: it would walk
 * `DOT_CLEARANCE_PX` per dot into the neighbouring column, in a panel whose
 * entire job is to say which stage broke. `maxSpreadPx` bounds the walk; once
 * nothing inside the cap is clear, the least-crowded candidate wins, so a huge
 * pile overlaps within its own lane rather than leaving it.
 *
 * @param marks ordered by `value` ascending.
 * @param yOf maps a value to % from the top of the plot.
 * @param plotHeightPx used to convert that % into pixels.
 * @param maxSpreadPx the maximum total width (in px) a pile may occupy, i.e.
 *   the largest `|dx|` is at most `maxSpreadPx / 2`.
 */
export function spreadCoincident<T extends { value: number }>(
  marks: T[],
  yOf: (value: number) => number,
  plotHeightPx: number,
  maxSpreadPx = 66,
): (T & { dx: number })[] {
  const placed: { x: number; y: number }[] = [];
  return marks.map((m) => {
    const y = (yOf(m.value) * plotHeightPx) / 100;
    // Only dots close enough vertically can overlap this one.
    const near = placed.filter((p) => Math.abs(p.y - y) < DOT_CLEARANCE_PX);
    const clearance = (x: number) =>
      near.reduce((d, p) => Math.min(d, Math.hypot(p.x - x, p.y - y)), Infinity);
    let dx = 0;
    let best = clearance(0);
    if (best < DOT_CLEARANCE_PX) {
      walk: for (let d = SWEEP_STEP_PX; d <= maxSpreadPx / 2; d += SWEEP_STEP_PX) {
        for (const x of [d, -d]) {
          const c = clearance(x);
          if (c >= DOT_CLEARANCE_PX) {
            dx = x;
            break walk;
          }
          if (c > best) {
            best = c;
            dx = x;
          }
        }
      }
    }
    placed.push({ x: dx, y });
    return { ...m, dx };
  });
}
