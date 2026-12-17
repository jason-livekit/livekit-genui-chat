/*
 * The LiveKit Cloud dashboard charts (vendor/cloud, synced from ~/code/web) behind
 * a simple data shape the model can write.
 *
 * The real charts take the dashboard's own formats (protobuf time series, scalar
 * messages, box-plot summaries) and a measured pixel width. This file builds
 * those from plain rows and arrays, measures the space, and otherwise passes
 * through, so what's drawn is exactly the dashboard's chart: same tooltips,
 * legends, reference lines, palette and number formatting.
 *
 * Time-series rows: [{ t: "2026-10-16T09:00", Sessions: 120, Errors: 3 }, ...]
 *   t is an ISO date/time or epoch ms; every other key is a series.
 * Inside a <tile> a chart fills the tile (edge to edge, its height), the way the dashboard's
 * tiles draw it; elsewhere it takes its `height` word.
 */
import { create } from '@bufbuild/protobuf';
import { timestampFromMs } from '@bufbuild/protobuf/wkt';
import { useMeasure } from 'react-use';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@bytes/src/components/Table';
import {
  AnalyticsDistributionDataSchema, AnalyticsScalarDataSchema, AnalyticsTimeSeries_AnnotationSchema, AnalyticsTimeSeries_DataPointSchema,
  AnalyticsTimeSeries_ValueSchema, AnalyticsTimeSeriesSchema, AnalyticsUnit_Type, AnalyticsUnitSchema,
} from '@/gen/proto/cloud_analytics_pb';
import { LineChart } from '@/components/analytics-v2/charts/LineChart';
import { LineChartTrendGraph } from '@/components/analytics-v2/charts/LineChartTrendGraph';
import { BarChart } from '@/components/analytics-v2/charts/BarChart';
import { Histogram } from '@/components/analytics-v2/charts/Histogram';
import { HistogramTrendGraph } from '@/components/analytics-v2/charts/HistogramTrendGraph';
import { PercentileColumnChart } from '@/components/analytics-v2/charts/percentile-column-chart/PercentileColumnChart';
import { summarizeLatencyBox } from '@/components/analytics-v2/charts/percentile-column-chart/percentile-box-stats';
import { Distribution } from '@/components/analytics-v2/distributions/Distribution';
import { DistributionBar } from '@/components/analytics-v2/distributions/DistributionBar';
import { DistributionBarChart } from '@/components/analytics-v2/distributions/DistributionBarChart';
import { readableScalar } from '@/lib/readable-values/readable-scalar';
import { NoTileData } from '@/components/analytics-v2/NoTileData';
import { useTile } from './dashboard.jsx';
import { CHART_COLORS, CHART_HEIGHT, CHART_UNITS } from './tokens.js';

const HEIGHT = CHART_HEIGHT;
// The dashboard's rotating palette, for charts that take a colour per series.
const PALETTE = ['chart1', 'chart2', 'chart3', 'chart4', 'chart5', 'chart6', 'chart7', 'chart8'];

const unitType = (u) => AnalyticsUnit_Type[CHART_UNITS[u] ?? 'Quantity'];
const unitMsg = (u) => create(AnalyticsUnitSchema, { type: unitType(u) });
const num = (v) => (typeof v === 'number' ? v : Number(v));
const floatScalar = (v, unit, name) => create(AnalyticsScalarDataSchema, { name, scalar: { case: 'floatValue', value: num(v) }, unit: unitMsg(unit) });

function timeOf(t, i, n) {
  if (typeof t === 'number' && Number.isFinite(t)) return t;
  const ms = Date.parse(String(t ?? ''));
  return Number.isFinite(ms) ? ms : Date.now() - (n - 1 - i) * 3600_000; // no usable time: hourly, ending now
}
const msOf = (t) => (typeof t === 'number' && Number.isFinite(t) ? t : Date.parse(String(t ?? '')));

// Plain rows -> the dashboard's AnalyticsTimeSeries, plus the time window it covers.
// markers: [{ t, label }] become the series' annotations (vertical dashed lines with a label).
export function toTimeSeries(rows, unit, summary, markers) {
  const list = (Array.isArray(rows) ? rows : []).filter((r) => r && typeof r === 'object');
  const names = [...new Set(list.flatMap((r) => Object.keys(r).filter((k) => k !== 't' && Number.isFinite(num(r[k])))))];
  const points = list
    .map((r, i) => ({ ms: timeOf(r.t, i, list.length), r }))
    .sort((a, b) => a.ms - b.ms)
    .map(({ ms, r }) => create(AnalyticsTimeSeries_DataPointSchema, {
      timestamp: timestampFromMs(ms),
      values: names.filter((n) => Number.isFinite(num(r[n]))).map((n) => create(AnalyticsTimeSeries_ValueSchema, { timeSeriesName: n, value: num(r[n]) })),
    }));
  const annotations = (Array.isArray(markers) ? markers : [])
    .filter((m) => m && typeof m === 'object' && Number.isFinite(msOf(m.t)))
    .map((m) => create(AnalyticsTimeSeries_AnnotationSchema, { timestamp: timestampFromMs(msOf(m.t)), label: String(m.label ?? '') }));
  const timeSeries = create(AnalyticsTimeSeriesSchema, {
    dataPoints: points,
    metadata: Object.fromEntries(names.map((n) => [n, { unit: unitMsg(unit) }])),
    summary: Number.isFinite(num(summary)) ? floatScalar(summary, unit) : undefined,
    annotations,
  });
  const first = points[0] ? Number(points[0].timestamp.seconds) * 1000 : Date.now() - 3600_000;
  const last = points.length ? Number(points[points.length - 1].timestamp.seconds) * 1000 : Date.now();
  return { timeSeries, timeDomain: [first, last], empty: !points.length || !names.length };
}

// The dashboard charts draw to a pixel size; this hands them the space they're given.
// In a tile: the whole tile, edge to edge. Elsewhere: the full width at a fixed height.
function Measured({ id, height, children }) {
  const tile = useTile();
  const fill = tile && tile.height !== 'auto';
  const [ref, size] = useMeasure();
  const h = fill ? Math.floor(size.height) : height;
  return (
    <div {...id} ref={ref} className={fill ? 'col-[frame-full]! row-[frame-full]! h-full min-h-0 w-full min-w-0' : 'lk-enter w-full min-w-0'} style={fill ? undefined : { height }}>
      {size.width > 0 && h > 0 ? children(Math.floor(size.width), h) : null}
    </div>
  );
}

function NoData({ id }) {
  const tile = useTile();
  if (tile) return <div {...id} className="h-full w-full"><NoTileData /></div>;
  return <div {...id} className="text-fg4 border-separator1 grid h-24 place-items-center rounded-lg border border-dashed text-sm">No data yet</div>;
}

const reference = (r) => (r && typeof r === 'object' && Number.isFinite(num(r.value)) ? { label: String(r.label ?? ''), value: num(r.value) } : undefined);
const seriesColors = (c) => (c && typeof c === 'object' ? Object.fromEntries(Object.entries(c).filter(([, v]) => CHART_COLORS.includes(v))) : undefined);
const nameList = (l) => (Array.isArray(l) && l.length ? l.map(String) : undefined);
// a tile shorter than "lg" has no room for axes (the dashboard's Small/Medium tiles)
const compactIn = (tile) => !!tile && (tile.height === 'sm' || tile.height === 'md');

export function CloudLineChart({ p, id }) {
  const tile = useTile();
  const { timeSeries, timeDomain, empty } = toTimeSeries(p.data, p.unit, p.summary, p.markers);
  if (empty) return <NoData id={id} />;
  const height = HEIGHT[p.height];
  const style = {
    stepped: p.stepped ? 'before' : undefined,
    colorNameBySeries: seriesColors(p.colors),
    seriesOrder: nameList(p.order),
    fillSeries: nameList(p.fill),
  };
  const summaries = p.summaries && typeof p.summaries === 'object' && !Array.isArray(p.summaries)
    ? Object.fromEntries(Object.entries(p.summaries).filter(([, v]) => Number.isFinite(num(v))).map(([k, v]) => [k, floatScalar(v, p.unit, k)]))
    : null;
  if (p.trend || summaries) {
    return (
      <Measured id={id} height={height}>
        {(width, h) => (
          <LineChartTrendGraph width={width} height={h} timeSeries={timeSeries} timeDomain={timeDomain} withScales={summaries ? !compactIn(tile) && !p.trend : false}
            summariesBySeries={summaries ?? undefined} withLeftGapFiller={!!tile} {...style} />
        )}
      </Measured>
    );
  }
  const withScales = !compactIn(tile);
  return (
    <Measured id={id} height={height}>
      {(width, h) => (
        <LineChart width={width} height={h} timeSeries={timeSeries} timeDomain={timeDomain} withScales={withScales}
          withLegend={withScales || Object.keys(timeSeries.metadata).length > 1} withCrosshair={withScales}
          referenceLine={reference(p.referenceLine)} {...style} />
      )}
    </Measured>
  );
}

export function CloudHistogram({ p, id }) {
  const tile = useTile();
  const { timeSeries, timeDomain, empty } = toTimeSeries(p.data, p.unit, p.summary, p.markers);
  if (empty) return <NoData id={id} />;
  const height = HEIGHT[p.height];
  const before = p.unavailableBefore && typeof p.unavailableBefore === 'object' && Number.isFinite(msOf(p.unavailableBefore.t))
    ? { timestampMs: msOf(p.unavailableBefore.t), label: String(p.unavailableBefore.label ?? 'No data') }
    : undefined;
  const common = {
    timeSeries, timeDomain, stacked: !!p.stacked, withValueLabels: !!p.valueLabels, unavailableBefore: before,
    colorNameBySeries: seriesColors(p.colors), seriesOrder: nameList(p.order), referenceLine: reference(p.referenceLine),
  };
  if (p.trend) {
    return <Measured id={id} height={height}>{(width, h) => <HistogramTrendGraph width={width} height={h} {...common} />}</Measured>;
  }
  const withScales = !compactIn(tile);
  return (
    <Measured id={id} height={height}>
      {(width, h) => <Histogram width={width} height={h} withScales={withScales} withLegend {...common} />}
    </Measured>
  );
}

export function CloudBarChart({ p, id }) {
  const labels = (p.labels ?? []).map(String);
  const series = (p.series ?? []).filter((s) => s && typeof s === 'object').map((s, i) => ({
    label: String(s.name ?? `Series ${i + 1}`),
    data: labels.map((_, j) => (Number.isFinite(num(s.values?.[j])) ? num(s.values[j]) : 0)),
    colorName: CHART_COLORS.includes(s.color) ? s.color : PALETTE[i % PALETTE.length],
  }));
  if (!labels.length || !series.length) return <NoData id={id} />;
  return (
    <div {...id} className="lk-enter w-full min-w-0">
      <BarChart labels={labels} series={series} mode={p.stacked ? 'stacked' : 'grouped'} height={HEIGHT[p.height]} unit={unitType(p.unit)}
        withValueLabels={!!p.valueLabels} referenceLine={reference(p.referenceLine)} />
    </div>
  );
}

export function CloudPercentileChart({ p, id }) {
  const columns = (p.columns ?? []).filter((c) => c && typeof c === 'object').map((c, i) => ({
    ...summarizeLatencyBox((Array.isArray(c.samples) ? c.samples : []).map(num)),
    key: String(c.label ?? i),
    label: String(c.label ?? `Column ${i + 1}`),
    colorName: PALETTE[i % PALETTE.length],
  }));
  if (!columns.length) return <NoData id={id} />;
  return (
    <div {...id} className="lk-enter w-full min-w-0">
      <PercentileColumnChart columns={columns} unit={unitType(p.unit)} height={HEIGHT[p.height] + 120} />
    </div>
  );
}

// ---------------------------------------------------------------- distributions: one shape, four looks
// segments: [{ name, value }] -> the dashboard's AnalyticsDistributionData
function toDistribution(segments, unit) {
  return create(AnalyticsDistributionDataSchema, {
    distribution: segments.map((s) => floatScalar(s.value, unit, String(s.name ?? ''))),
  });
}
// The list's value column is named for its unit, as the dashboard's DistributionTable does.
const VALUE_HEADER = { count: 'Count', seconds: 'Duration', ms: 'Milliseconds', percent: 'Percentage', bytes: 'Data', bps: 'Rate', fps: 'Frames per second' };

export function CloudDistribution({ p, id }) {
  const tile = useTile();
  const segments = (p.segments ?? []).filter((s) => s && typeof s === 'object' && Number.isFinite(num(s.value)));
  if (!segments.length) return <NoData id={id} />;
  const data = toDistribution(segments, p.unit);
  switch (p.variant) {
    case 'bars': // one bar per segment, side by side (the dashboard's DistributionBarChart)
      return (
        <Measured id={id} height={HEIGHT[p.height]}>
          {(width, h) => <DistributionBarChart width={width} height={h} data={data} orientation="horizontal" />}
        </Measured>
      );
    case 'list': // ranked rows (the dashboard's DistributionTable, drawn with Bytes' Table)
      return (
        <div {...id} className={tile ? 'col-[frame-full]! row-[frame-full]! min-h-0 overflow-y-auto px-1' : 'lk-enter w-full min-w-0'}>
          <Table className="w-full table-fixed">
            <TableHeader>
              <TableRow><TableHead className="w-[3ch]">#</TableHead><TableHead>Name</TableHead><TableHead className="w-[100px]">{VALUE_HEADER[p.unit] ?? 'Count'}</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {data.distribution.map((d, i) => (
                <TableRow key={i} className="hover:bg-bg2 h-8">
                  <TableCell className="text-fg3">{i + 1}</TableCell>
                  <TableCell className="truncate" title={d.name}>{d.name}</TableCell>
                  <TableCell className="tabular-nums">{readableScalar(d)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      );
    case 'bar': // one segmented bar with a legend (the dashboard's DistributionBar)
      return (
        <div {...id} className="lk-enter w-full min-w-0 self-center">
          <DistributionBar data={data} order={p.order === 'alphabetical' ? 'alphabetical' : 'as-given'} legend="name-first"
            legendAside={p.total ? <span className="text-mono-caps text-fg4 text-xs whitespace-nowrap">{p.total}</span> : undefined} />
        </div>
      );
    default: // donut
      // the legend drops under the donut when the space is narrow
      return <div {...id} className="lk-enter grid w-full min-w-0 place-items-center [&>div]:flex-wrap [&>div]:gap-y-2"><Distribution data={data} variant={p.size === 'lg' ? 'large' : 'medium'} /></div>;
  }
}
