/**
 * Distribution summary for {@link PercentileColumnChart}. Pure — no React, no DOM.
 *
 * Every value this module returns is an observation the caller passed in. Nothing
 * is interpolated: a percentile the panel prints must be a latency some turn
 * actually produced, which is the defect this module exists to prevent.
 */

/**
 * Below this the dots ARE the distribution — no box, whiskers or tail. Twenty
 * is the usual statistical floor for summary statistics: under it a quartile
 * describes the sample rather than the stage, so the chart shows the turns
 * themselves instead of a summary of them.
 */
export const BOX_MIN_N = 20;
/**
 * At or below this, out-of-fence observations are drawn individually. Above it
 * they are a rate rather than incidents, and Tukey's rule mechanically produces
 * hundreds of dots (~0.7% of samples even for normal data).
 */
export const DOT_MAX_N = 100;
/** Tukey's inner-fence multiplier, applied in log space. */
export const FENCE_K = 1.5;
/** Log-space floor; a 0 ms observation would otherwise be log10(0) = -Infinity. */
export const MIN_MS = 0.1;

/** 1-indexed nearest rank for percentile `p` over `n` samples. */
export function rankOf(p: number, n: number): number {
  return Math.min(n, Math.max(1, Math.ceil((p / 100) * n)));
}

/** Percentile by nearest rank over an ASCENDING array. Returns 0 for empty. */
export function nearestRank(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  return sorted[rankOf(p, sorted.length) - 1]!;
}

/**
 * Which of p90/p95/p99 resolve to a distinct, non-maximal observation at this n.
 *
 * A percentile whose rank equals n IS the slowest observation, so printing it as
 * "p99" dresses the max up as a distribution fact. A percentile sharing a rank
 * with the one below it is the same observation drawn twice. Both are dropped,
 * which self-gates to p90 from n = 10, p95 from 20, p99 from 100 — no constant
 * to tune. Only reached from {@link BOX_MIN_N} up, so a box always carries at
 * least p90 and p95.
 */
export function earnedTailRanks(n: number): number[] {
  const out: number[] = [];
  let prev = rankOf(75, n);
  for (const p of [90, 95, 99]) {
    const r = rankOf(p, n);
    if (r < n && r > prev) {
      out.push(p);
      prev = r;
    }
  }
  return out;
}

/** A value's position in the log space the fence lives in, with the zero floor applied. */
const logOf = (v: number) => Math.log10(Math.max(v, MIN_MS));

/** Tukey's inner fence, in both the space it was computed in and the one it reads in. */
export interface LogFence {
  /** Inner-fence bounds in ms, for callers that think in latencies. */
  lo: number;
  hi: number;
  /**
   * The same bounds in log10 space. **Compare against these, never against `lo`/`hi`.**
   *
   * `10 ** Math.log10(v)` does not round-trip: 200 comes back as 200.00000000000003 and
   * 137 as 136.99999999999997. A stage with a perfectly constant latency has a zero-width
   * fence sitting exactly on its own value, so a linear comparison flags every single turn
   * as an outlier — or none — depending on which side of the value the float error lands.
   * The log-space bounds are the numbers the arithmetic actually produced, so a value on
   * the boundary compares equal to itself.
   *
   * They also carry the {@link MIN_MS} floor, which `lo`/`hi` lose: a stage reporting 0 ms
   * has a fence of exactly `MIN_MS`, and `0 >= 0.1` is false, so every turn would again be
   * flagged. {@link isInFence} applies the same floor to the value before comparing.
   */
  loLog: number;
  hiLog: number;
}

/**
 * Tukey's 1.5×IQR inner fence, computed on log10 values.
 *
 * A linear fence flags most of a healthy latency tail, because latency is
 * right-skewed; taking the fence in log space matches both the distribution and
 * the axis the chart already draws on. Quartiles here use nearest rank like
 * everything else, so the module has exactly one percentile function.
 *
 * @param sorted ASCENDING observations.
 */
export function logFence(sorted: number[]): LogFence {
  if (sorted.length === 0) return { lo: 0, hi: 0, loLog: -Infinity, hiLog: Infinity };
  // log10 is monotonic and so is the MIN_MS clamp, so a sorted input stays sorted.
  const logs = sorted.map(logOf);
  const l25 = nearestRank(logs, 25);
  const l75 = nearestRank(logs, 75);
  const spread = l75 - l25;
  const loLog = l25 - FENCE_K * spread;
  const hiLog = l75 + FENCE_K * spread;
  return { lo: 10 ** loLog, hi: 10 ** hiLog, loLog, hiLog };
}

/** True when `v` is inside the fence. Compares in log space — see {@link LogFence}. */
export function isInFence(v: number, fence: LogFence): boolean {
  const l = logOf(v);
  return l >= fence.loLog && l <= fence.hiLog;
}

/** One observation paired with an optional turn number. */
export interface OutlierPoint {
  value: number;
  /**
   * Turn number at session level if supplied via `summarizeLatencyBox(samples, turns)`;
   * undefined if no turn array was provided, and never a positional fallback (a
   * positional index that looks like a turn number is the bug this fixes).
   */
  turn?: number;
}

/**
 * Everything {@link PercentileColumnChart} needs to draw one column. Optional
 * members are absent — not zeroed — when the sample is too small to support
 * them, so the renderer never has to re-derive the sample-count rules.
 */
export interface BoxSummary {
  n: number;
  /**
   * Absent for a summary built from server-side percentiles rather than raw
   * samples — read only by {@link boxPlotDomain}, which falls back to the median.
   */
  min?: number;
  max: number;
  /** Absent for an empty (n = 0) summary — there is no mean of zero samples. */
  mean?: number;
  /**
   * The median on its own, for columns that have one without a box: a
   * `METRIC_SUMMARY` carries p50 but no quartiles. Read via {@link medianOf},
   * which prefers `quartiles.p50`.
   */
  median?: number;
  /** The box. Absent below {@link BOX_MIN_N}. */
  quartiles?: { p25: number; p50: number; p75: number };
  /**
   * The box's stand-in for a summary built from server-side percentiles: a p95–p99 band, drawn
   * with the box's fill and edges. Never present alongside `quartiles`.
   */
  band?: { lo: { label: string; value: number }; hi: { label: string; value: number } };
  /** Most extreme observations still inside the fence. Absent below {@link BOX_MIN_N}. */
  whiskers?: { lo: number; hi: number };
  /** Earned tail levels, ascending. Empty below {@link BOX_MIN_N}. */
  tail: { label: string; value: number }[];
  /**
   * Individually drawable outlier observations. Below {@link BOX_MIN_N} there is
   * no fence to be outside of, so this holds every observation instead; empty
   * above {@link DOT_MAX_N}, where out-of-fence turns are a count, not a list.
   */
  outliers: OutlierPoint[];
  /** Out-of-fence count when there are too many to draw. 0 at or below {@link DOT_MAX_N}. */
  beyondCount: number;
}

/** A column's median, from a full box or from a summary that carries only p50. */
export function medianOf(column: Pick<BoxSummary, 'quartiles' | 'median'>): number | undefined {
  return column.quartiles?.p50 ?? column.median;
}

/**
 * Distribution summary for a latency line.
 *
 * @param samples The observations to summarize (typically latency values).
 * @param turns Optional array parallel to samples, providing the turn number for
 *   each observation. When supplied, outliers carry their corresponding turn
 *   numbers; when omitted, outliers have `turn === undefined`. An individual entry
 *   may be undefined too, for a sample whose turn could not be established — the
 *   dot then reads as a bare value. Never falls back to positional indices, which
 *   would be the bug this parameter exists to prevent.
 */
export function summarizeLatencyBox(
  rawSamples: number[],
  rawTurns?: (number | undefined)[],
): BoxSummary {
  // Drop anything that isn't a real measurement, keeping each turn with its value.
  // A NaN survives `sort` in an arbitrary slot and propagates into whichever quartile
  // lands on it, and the renderer turns that into `top: NaN%` — a mark silently drawn
  // at the wrong height with a `NaN ms` label. Multi-modal pipelines derive some stages
  // by subtracting optional metrics, so this is reachable from real data, not just bad
  // input. `n` counts turns that produced a usable measurement.
  const samples: number[] = [];
  const turns: (number | undefined)[] = [];
  for (let i = 0; i < rawSamples.length; i++) {
    const v = rawSamples[i]!;
    if (!Number.isFinite(v)) continue;
    samples.push(v);
    if (rawTurns) turns.push(rawTurns[i]);
  }
  const n = samples.length;
  if (n === 0) return { n: 0, min: 0, max: 0, tail: [], outliers: [], beyondCount: 0 };

  // Every observation as a point, value-ascending with its turn attached. The
  // small-n branch returns these wholesale and the fence filter below consumes
  // them — either way they end up as `spreadCoincident` marks, which require
  // ascending order.
  const points: OutlierPoint[] = samples
    .map((value, i): OutlierPoint => (rawTurns ? { value, turn: turns[i] } : { value }))
    .sort((a, b) => a.value - b.value);
  const sorted = points.map((p) => p.value);
  const base = {
    n,
    min: sorted[0]!,
    max: sorted[n - 1]!,
    mean: samples.reduce((a, b) => a + b, 0) / n,
  };

  // Under BOX_MIN_N turns there are no quartiles and no fence — show the turns.
  if (n < BOX_MIN_N) {
    return { ...base, tail: [], outliers: points, beyondCount: 0 };
  }

  const fence = logFence(sorted);
  const inliers = sorted.filter((v) => isInFence(v, fence));
  const out = points.filter((o) => !isInFence(o.value, fence));

  return {
    ...base,
    quartiles: {
      p25: nearestRank(sorted, 25),
      p50: nearestRank(sorted, 50),
      p75: nearestRank(sorted, 75),
    },
    // With the log-space comparison a zero-width fence sits exactly on p25 == p75,
    // which ARE observations, so `inliers` always holds at least those. The
    // `?? base.min/max` guards keep a whisker defined if that ever stops holding —
    // it did once, when the comparison round-tripped through `10 ** log10(v)`.
    whiskers: {
      lo: inliers[0] ?? base.min,
      hi: inliers[inliers.length - 1] ?? base.max,
    },
    tail: earnedTailRanks(n).map((p) => ({ label: `p${p}`, value: nearestRank(sorted, p) })),
    outliers: n <= DOT_MAX_N ? out : [],
    beyondCount: n > DOT_MAX_N ? out.length : 0,
  };
}

/**
 * Log-axis domain covering the marks that actually render — box, whiskers and
 * earned tail lines — rather than min…max.
 *
 * Anchoring on min…max lets a single out-of-fence turn spend two decades of the
 * axis on empty space and flattens every box into a sliver, which is the reason
 * the current panel is hard to read. Observations outside this range are pinned
 * to the plot edge by the renderer, so nothing is hidden.
 */
export function boxPlotDomain(columns: BoxSummary[]): { lo: number; hi: number } {
  const lows: number[] = [];
  const highs: number[] = [];
  for (const c of columns) {
    if (c.n === 0) continue;
    if (c.whiskers) {
      // The whiskers always contain the box, so these two cover it. The fence is
      // `l25 - 1.5*spread` to `l75 + 1.5*spread` with `spread >= 0`, so it can never
      // exclude its own quartiles; p25 and p75 are therefore always in-fence, and the
      // whisker ends reach at least that far. See the invariant test.
      lows.push(c.whiskers.lo);
      highs.push(c.whiskers.hi);
    } else {
      // No fence below BOX_MIN_N, so every observation is a drawn mark. A
      // tail-only column has no min either — its median is the lowest mark.
      lows.push(c.min ?? medianOf(c) ?? c.max);
      highs.push(c.max);
    }
    for (const t of c.tail) highs.push(t.value);
    if (c.band) highs.push(c.band.hi.value);
  }
  if (lows.length === 0) return { lo: MIN_MS, hi: MIN_MS * 10 };
  const lo = Math.max(MIN_MS, Math.min(...lows));
  const hi = Math.max(...highs);
  return { lo, hi: hi > lo ? hi : lo * 10 };
}

/**
 * Mantissa sets, coarse to fine. The first that yields enough gridlines wins, so
 * a wide domain keeps the conventional 1–2–5 steps and only a narrow one pays
 * for the extra density.
 */
const TICK_MANTISSAS = [
  [1, 2, 5],
  [1, 2, 3, 5, 7],
  [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9],
];
/** Fewer than this and the axis stops conveying scale. */
const MIN_TICKS = 3;

function ticksFrom(mantissas: number[], lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let e = Math.floor(Math.log10(lo)); Math.pow(10, e) <= hi * 1.0001; e++) {
    for (const m of mantissas) {
      const v = m * Math.pow(10, e);
      if (v >= lo && v <= hi) out.push(v);
    }
  }
  return out;
}

/**
 * Log gridline values within [lo, hi].
 *
 * Pass the PADDED domain — the same range the renderer maps values onto — or the
 * top and bottom gridlines fall outside the plot.
 *
 * Preconditions: `lo` and `hi` must be positive finite numbers with `hi > lo`. The
 * function enforces `lo >= MIN_MS` and returns `[]` for degenerate domains.
 */
export function logTicks(lo: number, hi: number): number[] {
  // Guard against non-positive or NaN values, and degenerate domains.
  lo = Math.max(lo, MIN_MS);
  if (hi <= lo || !Number.isFinite(lo) || !Number.isFinite(hi)) return [];

  let best: number[] = [];
  for (const mantissas of TICK_MANTISSAS) {
    const out = ticksFrom(mantissas, lo, hi);
    if (out.length >= MIN_TICKS) return out;
    if (out.length > best.length) best = out;
  }
  if (best.length > 0) return best;
  // Nothing round fits — space MIN_TICKS geometrically. Rounding to 2 significant
  // figures for readability; drop rounding if it takes a value outside the domain.
  const step = (Math.log10(hi) - Math.log10(lo)) / (MIN_TICKS + 1);
  const candidates: number[] = [];
  for (let i = 0; i < MIN_TICKS; i++) {
    const v = 10 ** (Math.log10(lo) + step * (i + 1));
    const rounded = Number(v.toPrecision(2));
    // Use rounded value if it stays in range, else use the unrounded value.
    candidates.push(rounded >= lo && rounded <= hi ? rounded : v);
  }
  // Filter to in-range, ascending, unique values.
  return candidates.filter((v, i, a) => v >= lo && v <= hi && a.indexOf(v) === i);
}
