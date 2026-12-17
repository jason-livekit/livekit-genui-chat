/*
 * The LiveKit Cloud dashboard's data-display parts (vendor/cloud, synced from ~/code/web)
 * behind plain props the model can write: tiles, stat tiles, big numbers, meters, statuses,
 * detail fields, categorical labels, event lists, agent cards, and the table's cell formats.
 *
 * Where the Cloud part is self-contained it's vendored and drawn as-is (Frame, StatTile, Scalar,
 * UsageIndicator, SessionStatus, the timestamp and duration popups, SipStatusBadge, Tags,
 * Metadata, TestResultIndicator, NoTileData). Where vendoring would drag in the app (routing,
 * queries, react-table, motion), the markup is reproduced here with the same Bytes classes.
 */
import { createContext, useContext } from 'react';
import { create } from '@bufbuild/protobuf';
import { timestampFromMs } from '@bufbuild/protobuf/wkt';
import { Badge } from '@bytes/src/components/Badge';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@bytes/src/components/Table';
import { EmptyValue } from '@bytes/src/components/EmptyValue';
import { TextTooltip } from '@bytes/src/components/TextTooltip';
import { ValueDecorator } from '@bytes/src/components/ValueDecorator';
import { cn } from '@bytes/src/lib/utils';
import * as Icons from '@bytes/gen/icons';
import {
  AnalyticsLayout_Tile_Height, AnalyticsLayout_Tile_Width, AnalyticsScalarData_Custom_FractionSchema,
  AnalyticsScalarDataSchema, AnalyticsUnit_Type,
} from '@/gen/proto/cloud_analytics_pb';
import { Frame } from '@/components/analytics-v2/Frame';
import { StatTile } from '@/components/analytics-v2/StatTile';
import { UsageIndicator } from '@/components/analytics-v2/UsageIndicator';
import { TestResultIndicator } from '@/components/analytics-v2/TestResultIndicator';
import { NoTileData } from '@/components/analytics-v2/NoTileData';
import { Scalar, ScalarSmall } from '@/components/analytics-v2/scalar/Scalar';
import { Tags } from '@/components/analytics-v2/Tag';
import { SipStatusBadge } from '@/components/analytics-v2/sip/SipStatusBadge';
import { SessionStatus } from '@/components/SessionStatus';
import { TimestampWithDetailPopup } from '@/components/TimestampWithDetailPopup';
import { DurationWithDetailPopup } from '@/components/DurationWithDetailPopup';
import { Metadata, MetadataField } from '@/components/hero/Metadata';
import { readableNumber, readableNumberFull } from '@/lib/readable-values/readable-numbers';
import { RIGHT_ALIGNED, cellPlan, kindOf, normalizeStatus, shortAge, toDelta, toMs } from './cells.js';
import { CHART_UNITS, DECORATOR_COLOR, ICONS, TILE_HEIGHT, TILE_WIDTH } from './tokens.js';
import './cloud.css';

// ---------------------------------------------------------------- tiles
// What a chart or number inside a tile needs to know: the tile's height (sm | md | lg | auto).
const TileContext = createContext(null);
export const useTile = () => useContext(TileContext);

const unitType = (u) => AnalyticsUnit_Type[CHART_UNITS[u] ?? 'Quantity'];
const isUnit = (u) => typeof u === 'string' && u in CHART_UNITS;
const glyph = (name, className) => { const I = Icons[ICONS[name]] ?? (name in Icons ? Icons[name] : null); return I ? <I aria-hidden className={className} /> : null; };
// a tile or stat tile takes its column span only as a direct child of <tiles>
const span = (node, width) => (node.parent?.type === 'tiles' ? TILE_WIDTH[width] ?? TILE_WIDTH['1/3'] : 'w-full');

export function Tiles({ id, kids }) {
  return <div {...id} className="lk-enter @container grid w-full min-w-0 grid-cols-12 gap-3">{kids}</div>;
}

export function Tile({ p, node, id, kids }) {
  const height = AnalyticsLayout_Tile_Height[TILE_HEIGHT[p.height]];
  // The tile's content area is a grid: one child can span it (a chart bleeds to the edges);
  // several are stacked in one cell so they don't spill into the grid's spare rows.
  const body = kids.length > 1 ? <div className="flex min-h-0 min-w-0 flex-col gap-2">{kids}</div> : kids;
  return (
    <div {...id} className={cn('lk-enter min-w-0', span(node, p.width))}>
      <TileContext.Provider value={{ height: p.height }}>
        <Frame label={p.label ?? ''} description={p.info ?? ''} width={AnalyticsLayout_Tile_Width.W_full} height={height}>{body}</Frame>
      </TileContext.Provider>
    </div>
  );
}

// ---------------------------------------------------------------- numbers
/** A value for display: numbers through the Cloud's readableNumber, a unit word appended otherwise. */
export function readable(value, unit) {
  if (value == null || value === '') return undefined;
  if (typeof value === 'object' && value && 'count' in value) return readableNumber(fraction(value), isUnit(unit) ? { unit: unitType(unit) } : {});
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (isUnit(unit) && unit !== 'count') return readableNumber(value, { unit: unitType(unit) });
    return readableNumberFull(value) + (unit && unit !== 'count' ? ` ${unit}` : '');
  }
  return String(value) + (unit && !isUnit(unit) ? ` ${unit}` : '');
}
const fraction = (v) => create(AnalyticsScalarData_Custom_FractionSchema, { count: BigInt(Math.round(Number(v.count) || 0)), total: BigInt(Math.round(Number(v.total) || 0)) });

/** Plain value + unit word → the Cloud's AnalyticsScalarData, which Scalar and ScalarSmall format. */
export function toScalar(value, unit) {
  if (value && typeof value === 'object' && 'count' in value) {
    return create(AnalyticsScalarDataSchema, { scalar: { case: 'custom', value: { custom: { case: 'fraction', value: fraction(value) } } }, unit: { type: unitType(unit) } });
  }
  if (unit === 'time') {
    const ms = toMs(value);
    if (ms != null) return create(AnalyticsScalarDataSchema, { scalar: { case: 'timeStamp', value: timestampFromMs(ms) } });
  }
  if (typeof value === 'number' && Number.isFinite(value) && (!unit || isUnit(unit))) {
    return create(AnalyticsScalarDataSchema, { scalar: { case: 'floatValue', value }, unit: { type: unitType(unit) } });
  }
  return create(AnalyticsScalarDataSchema, { scalar: { case: 'stringValue', value: readable(value, unit) ?? '' } });
}

export function Stat({ p, id }) {
  const tile = useTile();
  const data = toScalar(p.value, p.unit);
  const small = p.size === 'sm' || tile?.height === 'sm';
  if (tile) {
    return small
      ? <div {...id} className="min-w-0"><ScalarSmall data={data} /></div>
      : <div {...id} className="grid h-full min-w-0 place-content-center"><Scalar data={data} /></div>;
  }
  return (
    <div {...id} className="lk-enter flex min-w-0 flex-col gap-1">
      {p.label && <span className="text-fg3 text-mono-caps text-xs">{p.label}</span>}
      {small ? <div className="text-fg1 text-sm"><ScalarSmall data={data} /></div> : <div className="[&>div]:m-0"><Scalar data={data} /></div>}
    </div>
  );
}

export function CloudStatTile({ p, node, id }) {
  const delta = toDelta(p.delta, p.deltaTone);
  const caption = p.caption ?? (delta && delta.change == null ? delta.caption : undefined);
  const hasSecondLine = (props) => props.delta != null || props.caption != null;
  // A row of tiles shares one height: the Cloud's StatTile is a fixed one-liner without a
  // second line, so if any sibling has one, every tile in the row grows to match.
  const siblings = node.parent?.children?.filter((c) => c.type === 'StatTile') ?? [];
  const tall = hasSecondLine(p) || siblings.some((c) => hasSecondLine(c.props ?? {}));
  return (
    <div {...id} className={cn('lk-enter min-w-0', span(node, p.width), tall && '[&>div]:h-full')}>
      <StatTile
        label={p.label ?? ''}
        tooltip={p.info ?? ''}
        value={readable(p.value, p.unit)}
        emptyLabel={p.emptyLabel}
        delta={delta && delta.change != null ? delta : undefined}
        caption={caption ? <span className="text-fg4 text-xs">{caption}</span> : undefined}
        width={AnalyticsLayout_Tile_Width.W_full}
        height={tall ? AnalyticsLayout_Tile_Height.Dynamic : AnalyticsLayout_Tile_Height.Small}
      />
    </div>
  );
}

// ---------------------------------------------------------------- meters and bars
const pairOf = (unit) => (value, max) => readableNumber(fraction({ count: value, total: max }), isUnit(unit) && unit !== 'count' ? { unit: unitType(unit) } : {});

export function Meter({ p, id }) {
  const max = Number(p.max) > 0 ? Number(p.max) : 1;
  const value = Math.max(0, Number(p.value) || 0);
  const labels = p.labels ?? 'both';
  const meter = (
    <UsageIndicator
      value={value} max={max}
      low={max * (p.warnAt ?? 0.8)} high={max * (p.alarmAt ?? 1)}
      variant={p.compact ? 'compact' : 'default'}
      showPercentage={labels === 'both' || labels === 'percent'}
      showAbsoluteValue={labels === 'both' || labels === 'value'}
      formatPair={pairOf(p.unit)}
      valueTitle={`${readableNumberFull(value)} / ${readableNumberFull(max)}`}
      aria-label={p.label}
    />
  );
  return (
    <div {...id} className="lk-enter flex w-full min-w-0 flex-col gap-1.5">
      {p.label && <span className="text-fg3 text-xs">{p.label}</span>}
      {meter}
    </div>
  );
}

export function OutcomeBar({ p, id }) {
  const passed = Math.max(0, Number(p.passed) || 0), failed = Math.max(0, Number(p.failed) || 0), pending = Math.max(0, Number(p.pending) || 0);
  const total = passed + failed + pending;
  return (
    <div {...id} className="lk-enter flex w-full min-w-0 flex-col gap-1.5">
      {p.label && <span className="text-fg3 text-xs">{p.label}</span>}
      <TestResultIndicator count={passed} total={total} pendingCount={pending}>
        <span className="text-fg3 font-mono text-[10px] tracking-wider whitespace-nowrap uppercase">
          {passed} passed · {failed} failed{pending ? ` · ${pending} pending` : ''}
        </span>
      </TestResultIndicator>
    </div>
  );
}

// ---------------------------------------------------------------- status and labels
/** A raw status string, read for its domain, drawn as the Cloud's SessionStatus (dot or badge). */
export function Status({ p, id }) {
  const s = normalizeStatus(p.value, p.domain);
  return (
    <span {...id} className="lk-enter inline-flex items-center">
      <SessionStatus status={s.status} label={p.label ?? s.label} tooltip={p.info ?? s.tooltip} variant={p.variant === 'badge' ? 'badge' : 'default'} />
    </span>
  );
}

export function Decorator({ p, id, kids }) {
  const k = p.kind && p.value != null ? kindOf(p.value, p.kind) : null;
  const color = DECORATOR_COLOR[k?.color ?? p.color] ?? DECORATOR_COLOR.muted;
  const deco = (
    <ValueDecorator {...id} color={color} shouldPulse={!!k?.pulse} className={cn('text-sm', k?.tooltip && 'cursor-help')}>
      {k ? k.label : kids}
    </ValueDecorator>
  );
  return k?.tooltip ? <TextTooltip text={k.tooltip}>{deco}</TextTooltip> : deco;
}

export function EmptyState({ p, id, kids }) {
  if (!p.title) {
    return <div {...id} className="lk-enter min-h-16 w-full"><NoTileData message={p.description} wrap /></div>;
  }
  // Bytes' EmptyStateGraphic, 2d variant (the component itself needs `motion` for its 3d box).
  return (
    <div {...id} className="lk-enter w-full space-y-2 py-6 text-center">
      <div className="m-auto inline-flex"><div className="text-fg3 h-8 w-8 *:h-full *:w-full">{glyph(p.icon ?? 'search')}</div></div>
      <div className="grid justify-center gap-1">
        <h2 className="text-fg0 m-0 max-w-prose text-sm font-semibold">{p.title}</h2>
        {p.description && <div className="text-fg3 max-w-prose text-sm text-pretty">{p.description}</div>}
      </div>
      {kids.length > 0 && <div className="mt-4 flex justify-center gap-2">{kids}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- one value, in a format
const FEATURE_ICON = { Agents: 'AgentsSolidIcon', SIP: 'SipSolidIcon', Egress: 'EgressIcon', Ingress: 'IngressIcon' };

/** Draws a cellPlan (cells.js) with the Cloud's parts. */
export function Cell({ plan }) {
  switch (plan.kind) {
    case 'empty': return <EmptyValue />;
    case 'number': return <span className="tabular-nums" title={readableNumberFull(plan.value)}>{readable(plan.value, plan.unit)}</span>;
    case 'time': return <TimestampWithDetailPopup timestamp={plan.ms} timecode />;
    case 'ago': return <TimestampWithDetailPopup timestamp={plan.ms} relativeTime />;
    case 'duration': return <DurationWithDetailPopup durationMs={plan.ms} />;
    case 'mono': return <span className="font-mono" title={plan.title}>{plan.text}</span>;
    case 'code': return <span className="bg-bg3 inline-flex items-center gap-1 rounded-sm px-0.5 font-mono">{plan.text}</span>;
    case 'status': return <SessionStatus status={plan.status} label={plan.label} tooltip={plan.tooltip} />;
    case 'direction': return (
      <span className="inline-flex items-center gap-1">
        {plan.direction === 'inbound' && <Icons.SipInboundIcon className="size-3" />}
        {plan.direction === 'outbound' && <Icons.SipOutboundIcon className="size-3" />}
        {plan.text}
      </span>
    );
    case 'decorator': {
      const deco = <ValueDecorator color={DECORATOR_COLOR[plan.color] ?? DECORATOR_COLOR.muted} shouldPulse={!!plan.pulse} className={cn(plan.tooltip && 'cursor-help')}>{plan.label}</ValueDecorator>;
      return plan.tooltip ? <TextTooltip text={plan.tooltip}>{deco}</TextTooltip> : deco;
    }
    case 'sipCode': return <SipStatusBadge formattedStr={plan.text} />;
    case 'tags': return <Tags tags={plan.tags} />;
    case 'features': return (
      <span className="flex flex-wrap items-center gap-1">
        {plan.features.map((f) => { const I = Icons[FEATURE_ICON[f]]; return <Badge key={f} size="large" className="font-sans normal-case" leftIcon={I ? <I /> : undefined}>{f}</Badge>; })}
      </span>
    );
    case 'meter': return (
      <div className="grid max-w-40 grid-cols-[minmax(0px,100px)_minmax(0px,60px)] grid-rows-1 items-center gap-3">
        <UsageIndicator value={plan.ratio} optimum={0.7} low={0.8} high={0.9} />
        <span>{readableNumber(plan.ratio, { unit: AnalyticsUnit_Type.Percent })}</span>
      </div>
    );
    default: return <span className="truncate" title={plan.text}>{plan.text}</span>;
  }
}

// ---------------------------------------------------------------- tables
// Bytes' Table, with each column's values drawn in its format. Inside a tile it drops its own
// border, so the tile's frame is the only one.
export function DataTable({ p, id }) {
  const tile = useTile();
  const cols = (p.columns ?? []).filter((c) => c && typeof c === 'object' && c.key != null)
    .map((c) => ({ key: String(c.key), label: String(c.label ?? c.key), align: c.align, spec: { format: c.format, domain: c.domain, unit: c.unit } }));
  const rows = (p.rows ?? []).filter((r) => r && typeof r === 'object');
  const plans = rows.map((r) => cols.map((c) => cellPlan(r[c.key], c.spec)));
  // a column is right-aligned when it says so, or when it holds only numbers
  const right = cols.map((c, j) => c.align === 'right' || (c.align !== 'left' && plans.some((row) => row[j].kind !== 'empty') && plans.every((row) => RIGHT_ALIGNED.has(row[j].kind) || row[j].kind === 'empty')));
  return (
    <div {...id} className={cn('lk-enter w-full min-w-0 overflow-x-auto', tile ? 'col-[frame-full]! px-1' : 'border-separator1 rounded-lg border')}>
      <Table>
        {p.caption && <TableCaption>{p.caption}</TableCaption>}
        <TableHeader><TableRow>{cols.map((c, j) => <TableHead key={c.key} className={cn(right[j] && 'text-right')}>{c.label}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {plans.map((row, i) => (
            <TableRow key={i}>{row.map((plan, j) => <TableCell key={cols[j].key} className={cn('max-w-[30vw]', right[j] && 'text-right font-mono tabular-nums')}><Cell plan={plan} /></TableCell>)}</TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// ---------------------------------------------------------------- detail fields
export function Fields({ p, id }) {
  const items = (p.items ?? []).filter((it) => it && typeof it === 'object' && it.label != null);
  return (
    <div {...id} className="lk-enter w-full min-w-0">
      <Metadata>
        {items.map((it, i) => (
          <MetadataField key={i} label={String(it.label)} description={it.info ? String(it.info) : undefined} copyText={it.copy && it.value != null ? String(it.value) : undefined}>
            <span className="text-fg1 min-w-0 truncate text-sm"><Cell plan={cellPlan(it.value, it)} /></span>
          </MetadataField>
        ))}
      </Metadata>
    </div>
  );
}

// ---------------------------------------------------------------- event list (the agent dashboard's issues)
const LEVEL_FILL = { serious: 'fill-fgSerious1', moderate: 'fill-fgModerate', accent: 'fill-fgAccentPrimary1', success: 'fill-fgSuccess', muted: 'fill-fg4' };

function Sparkline({ buckets, fill }) {
  const values = (Array.isArray(buckets) ? buckets : []).map((v) => Math.max(0, Number(v) || 0));
  if (!values.length) return null;
  const peak = Math.max(1, ...values);
  const w = 100 / values.length;
  return (
    <svg className="block h-8 w-full" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      {values.map((v, i) => {
        const h = v > 0 ? Math.max(2, (v / peak) * 32) : 1;
        return <rect key={i} x={i * w + w * 0.1} width={w * 0.8} y={32 - h} height={h} className={v > 0 ? fill : 'fill-bg3'} />;
      })}
    </svg>
  );
}

function EventStat({ label, children, first }) {
  return (
    <div className={cn('flex min-w-0 flex-col', !first && 'border-separator1 border-l pl-3')}>
      <dt className="text-fg4 text-xxs text-mono-caps whitespace-nowrap">{label}</dt>
      <dd className="text-fg1 m-0 text-xs whitespace-nowrap">{children}</dd>
    </div>
  );
}
const age = (ms) => (ms == null ? <EmptyValue /> : <TimestampWithDetailPopup timestamp={ms}>{shortAge(ms)}</TimestampWithDetailPopup>);

export function EventList({ p, id }) {
  const items = (p.items ?? []).filter((it) => it && typeof it === 'object');
  if (!items.length) return <EmptyState p={{ description: p.empty ?? 'No events in this range.' }} id={id} kids={[]} />;
  return (
    <ul {...id} className="lk-enter border-separator1 m-0 w-full min-w-0 list-none overflow-hidden rounded-md border p-0">
      {items.map((it, i) => {
        const level = kindOf(it.level ?? 'info', 'level');
        const first = toMs(it.firstSeen), last = toMs(it.lastSeen);
        return (
          <li key={i} className="border-separator1 grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-2 gap-y-2 border-b px-4 py-3 font-mono text-sm last:border-b-0 @xl:grid-cols-[4.5rem_minmax(0,1fr)_15rem]">
            <span className="pt-0.5"><ValueDecorator color={DECORATOR_COLOR[level.color]} shouldPulse={!!level.pulse} className="text-xs">{level.label}</ValueDecorator></span>
            <div className="flex min-w-0 flex-col gap-1">
              {(it.tag || it.spiking) && (
                <div className="flex items-center gap-1.5">
                  {it.tag && <Badge variant="muted">{String(it.tag)}</Badge>}
                  {it.spiking && <Badge variant="warning">Spiking</Badge>}
                </div>
              )}
              <p className="text-fg1 m-0 line-clamp-2 max-w-[72ch] leading-5 text-pretty break-words" title={String(it.message ?? '')}>{String(it.message ?? '')}</p>
            </div>
            <div className="col-span-2 flex min-w-0 flex-col gap-1.5 @xl:col-span-1 @xl:pl-4">
              <dl className="m-0 flex gap-3">
                <EventStat label="First seen" first>{age(first)}</EventStat>
                <EventStat label="Last seen">{age(last)}</EventStat>
                <EventStat label="Count">{it.count != null ? readableNumber(Number(it.count) || 0) : <EmptyValue />}</EventStat>
              </dl>
              <Sparkline buckets={it.buckets} fill={LEVEL_FILL[level.color] ?? 'fill-fg4'} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------- deployment card (AgentCardView's markup)
const AGENT_TYPE_ICON = { cloud: ['CloudAgentIcon', ''], builder: ['CloudAgentBuilderIcon', 'text-fgAccentPrimary1'], 'self-hosted': ['CirclePlaceholderDashedIcon', ''] };
const AGENT_TYPE_LABEL = { cloud: 'Cloud agent', builder: 'Builder agent', 'self-hosted': 'Self-hosted agent' };

export function DeploymentCard({ p, id }) {
  const [iconName, iconClass] = AGENT_TYPE_ICON[p.type] ?? AGENT_TYPE_ICON.cloud;
  const TypeIcon = Icons[iconName];
  const metrics = (p.metrics ?? []).filter((m) => m && typeof m === 'object' && m.label != null);
  const status = p.status ? normalizeStatus(p.status, 'agent') : null;
  const deployed = toMs(p.deployed);
  const showVersion = p.version && p.type !== 'builder' && p.type !== 'self-hosted';
  return (
    <div {...id} className="lk-enter bg-bg1 border-separator1 relative flex w-full min-w-0 flex-col gap-3 overflow-hidden rounded border px-4 py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex min-w-0 items-center gap-2" title={p.name}>
          <span className="text-fg0 truncate text-sm">{p.name ?? 'Agent'}</span>
          {TypeIcon && <TextTooltip text={AGENT_TYPE_LABEL[p.type] ?? AGENT_TYPE_LABEL.cloud}><span className="flex"><TypeIcon aria-hidden className={cn('size-4', iconClass)} /></span></TextTooltip>}
        </div>
        {p.agentId ? <span className="text-fg4 truncate text-xs">{p.agentId}</span> : <div className="text-xs">&nbsp;</div>}
      </div>
      <div className="flex flex-wrap gap-x-10 gap-y-3">
        {metrics.map((m, i) => (
          <div key={i} className="flex flex-col">
            <span className="text-xxs text-fg3 text-mono-caps font-bold">{String(m.label)}</span>
            <span className="text-fg1 text-xs">{m.value == null || m.value === '' ? <EmptyValue /> : typeof m.value === 'number' ? readableNumberFull(m.value) : String(m.value)}</span>
          </div>
        ))}
      </div>
      <div className="border-separator1 -mx-4 mt-auto flex items-baseline justify-between gap-3 border-t px-4 pt-3">
        {status ? <SessionStatus status={status.status} label={status.label} tooltip={status.tooltip} /> : <span />}
        <span className="text-fg4 inline-flex max-w-full min-w-0 shrink items-baseline gap-1 overflow-hidden text-xs">
          {deployed != null ? (
            <>
              <span className="truncate">{p.type === 'builder' ? 'Last deployed' : 'Deployed'}</span>
              {showVersion && <span className="bg-bg3 text-xxs text-fg1 truncate rounded-sm px-0.5 font-mono">{p.version}</span>}
              <span className="truncate"><TimestampWithDetailPopup timestamp={deployed} relativeTime /></span>
            </>
          ) : (
            <span className="truncate">Not deployed yet</span>
          )}
        </span>
      </div>
    </div>
  );
}
