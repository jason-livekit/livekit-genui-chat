/*
 * The stage crew's warehouse: catalog type -> real Bytes component.
 * Props arrive as plain data from ops (functions as { fn: id } tickets), and
 * every one passes through the catalog's sanitize() first: unknown props are
 * dropped and bad values fall back to the default, so a model expression can
 * never reach a component as arbitrary styling. Allowed values live only in
 * the catalog (and the token maps it reads); nothing here keeps its own list.
 */
import { Button } from '@bytes/src/components/Button';
import { Badge } from '@bytes/src/components/Badge';
import { Switch } from '@bytes/src/components/Switch';
import { Separator } from '@bytes/src/components/Separator';
import { StatusIndicator } from '@bytes/src/components/StatusIndicator';
import { Tabs, TabsList, TabsTrigger } from '@bytes/src/components/Tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@bytes/src/components/Select';
import { Card } from '@bytes/src/components/Card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@bytes/src/components/Accordion';
import { Alert } from '@bytes/src/components/Alert';
import { Skeleton } from '@bytes/src/components/Skeleton';
import { Avatar } from '@bytes/src/components/Avatar';
import { Checkbox } from '@bytes/src/components/Checkbox';
import { Input } from '@bytes/src/components/Input';
import { Textarea } from '@bytes/src/components/Textarea';
import { Label } from '@bytes/src/components/Label';
import { linkVariants } from '@bytes/src/components/Link';
// from Jason's unmerged cursor/bytes-*-ec7d branches
import { Slider } from '@bytes/src/components/Slider';
import { Progress } from '@bytes/src/components/Progress';
import { Toggle } from '@bytes/src/components/Toggle';
import { ToggleGroup, ToggleGroupItem } from '@bytes/src/components/ToggleGroup';
import { RadioGroup, RadioGroupItem } from '@bytes/src/components/RadioGroup';
import { Kbd } from '@bytes/src/components/Kbd';
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@bytes/src/components/Item';
import { Calendar } from '@bytes/src/components/Calendar';
import { cn } from '@bytes/src/lib/utils';
import * as Icons from '@bytes/gen/icons';
import { sanitize } from '../catalog/catalog.js';
import { CloudBarChart, CloudDistribution, CloudHistogram, CloudLineChart, CloudPercentileChart } from './cloud-charts.jsx';
import { CloudStatTile, DataTable, Decorator, DeploymentCard, EmptyState, EventList, Fields, Meter, OutcomeBar, Stat, Status, Tile, Tiles } from './dashboard.jsx';
import { ALIGN, COLUMNS, ICONS, ICON_SIZE, JUSTIFY, RADIUS, SURFACE, TEXT_SIZE, TITLE, TONE, WEIGHT } from './tokens.js';

const space = (n) => (Number.isInteger(n) ? `calc(var(--spacing) * ${n})` : undefined);
const options = (list) => (Array.isArray(list) ? list : []).map((o) => (typeof o === 'object' && o ? { value: String(o.value), label: String(o.label ?? o.value), icon: o.icon } : { value: String(o), label: String(o) }));
const iconFor = (name) => (name && ICONS[name] ? Icons[ICONS[name]] : null);
const Glyph = ({ name, className }) => { const I = iconFor(name); return I ? <I className={className} aria-hidden="true" /> : null; };
// "YYYY-MM-DD" <-> Date, in local time (the calendar shows local days)
const toDate = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : undefined; };
const toIso = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : null);
const safeHref = (h) => (typeof h === 'string' && /^https:\/\//i.test(h) ? h : null);

// Every catalog primitive has an entry here (a test checks both directions).
const RENDER = {
  // ---------------------------------------------------------------- layout
  box: ({ p, id, kids }) => {
    const framed = p.border || p.surface;
    return (
      <div
        {...id}
        className={cn(
          'lk-enter flex min-w-0',
          p.direction === 'row' ? 'flex-row' : 'flex-col',
          p.border && 'border-separator1 border',
          framed ? SURFACE[p.surface] : null,
          framed ? RADIUS[p.radius] : null,
          ALIGN[p.align], JUSTIFY[p.justify], p.wrap && 'flex-wrap',
        )}
        style={{ gap: space(p.gap), padding: space(p.padding) }}
      >
        {kids}
      </div>
    );
  },
  grid: ({ p, id, kids }) => <div {...id} className={cn('lk-enter grid min-w-0', COLUMNS[p.columns])} style={{ gap: space(p.gap ?? 3) }}>{kids}</div>,
  separator: ({ id }) => <Separator {...id} />,
  // Bytes Card is sized for pages (min-w-100, gap-10); inside an answer it fills the column instead.
  card: ({ p, id, kids }) => (
    <Card {...id} className="lk-enter w-full max-w-none min-w-0 gap-5 p-5 pt-6" title={p.title ?? ''} description={p.description}>{kids.length ? kids : null}</Card>
  ),
  accordion: ({ p, id, kids }) => (
    <Accordion {...id} className="lk-enter w-full" {...(p.multiple ? { type: 'multiple' } : { type: 'single', collapsible: true })}>{kids}</Accordion>
  ),
  accordionItem: ({ p, node, kids }) => (
    <AccordionItem data-node-id={node.id} value={String(node.id)}>
      <AccordionTrigger>{p.title ?? ''}</AccordionTrigger>
      <AccordionContent><div className="flex flex-col gap-2">{kids}</div></AccordionContent>
    </AccordionItem>
  ),

  // ---------------------------------------------------------------- text
  text: ({ p, id, kids }) => (
    <p {...id} className={cn('lk-enter m-0 max-w-prose', TEXT_SIZE[p.size], TONE[p.tone], WEIGHT[p.weight], p.mono && 'font-mono', p.caps && 'text-mono-caps')}>{kids}</p>
  ),
  title: ({ p, id, kids }) => <div {...id} className={cn('lk-enter text-fg0', TITLE[p.size])}>{kids}</div>,
  bold: ({ id, kids }) => <strong {...id} className="text-fg0 font-semibold">{kids}</strong>,
  code: ({ id, kids }) => <code {...id} className="bg-bg3 rounded px-1 font-mono text-[0.9em]">{kids}</code>,
  codeblock: ({ id, kids }) => (
    <pre {...id} className="lk-enter bg-bg2 border-separator1 text-fg1 m-0 overflow-x-auto rounded-lg border px-4 py-3 font-mono text-sm leading-6 whitespace-pre-wrap">{kids}</pre>
  ),
  link: ({ p, id, kids }) => {
    const href = safeHref(p.href);
    if (!href) return <span {...id}>{kids}</span>;
    return <a {...id} href={href} target="_blank" rel="noreferrer noopener" className={linkVariants({ variant: p.variant })}>{kids}</a>;
  },
  kbd: ({ p, id, kids }) => <Kbd {...id} size={p.size}>{kids}</Kbd>,
  icon: ({ p, id }) => {
    const I = iconFor(p.name) ?? Icons.CircleInfoIcon;
    return <I {...id} className={cn('shrink-0', ICON_SIZE[p.size], TONE[p.tone])} />;
  },
  avatar: ({ p, id }) => <span {...id} className="lk-enter inline-flex"><Avatar user={p.name ? { name: p.name } : undefined} size={p.size} colorScheme={p.color} /></span>,

  // ---------------------------------------------------------------- data
  // columns: [{ key, label, align, format, domain, unit }]; each cell is drawn in its column's
  // format with the Cloud dashboard's own cell parts (see cells.js and dashboard.jsx)
  table: (a) => <DataTable {...a} />,
  item: ({ p, id, kids }) => (
    <Item {...id} className="lk-enter w-full" variant={p.variant} size={p.size}>
      {iconFor(p.icon) && <ItemMedia variant="icon"><Glyph name={p.icon} /></ItemMedia>}
      <ItemContent>
        {p.title && <ItemTitle>{p.title}</ItemTitle>}
        {p.description && <ItemDescription>{p.description}</ItemDescription>}
      </ItemContent>
      {kids.length > 0 && <ItemActions>{kids}</ItemActions>}
    </Item>
  ),
  stat: (a) => <Stat {...a} />,
  fields: (a) => <Fields {...a} />,
  eventList: (a) => <EventList {...a} />,
  deploymentCard: (a) => <DeploymentCard {...a} />,

  // ---------------------------------------------------------------- Cloud dashboard tiles (see dashboard.jsx)
  tiles: (a) => <Tiles {...a} />,
  tile: (a) => <Tile {...a} />,
  StatTile: (a) => <CloudStatTile {...a} />,

  // ---------------------------------------------------------------- charts (the Cloud dashboard's, see cloud-charts.jsx)
  lineChart: (a) => <CloudLineChart {...a} />,
  histogram: (a) => <CloudHistogram {...a} />,
  barChart: (a) => <CloudBarChart {...a} />,
  percentileChart: (a) => <CloudPercentileChart {...a} />,
  distribution: (a) => <CloudDistribution {...a} />,

  // ---------------------------------------------------------------- feedback
  badge: ({ p, id, kids }) => <Badge {...id} variant={p.variant} size={p.size}>{kids}</Badge>,
  // a raw status string (value + domain) reads the way the Cloud reads it; otherwise the Bytes dot as given
  status: (a) => (a.p.value != null && a.p.value !== '' ? <Status {...a} /> : <span {...a.id} className="lk-enter inline-flex"><StatusIndicator status={a.p.status} message={a.p.label} /></span>),
  decorator: (a) => <Decorator {...a} />,
  meter: (a) => <Meter {...a} />,
  outcomeBar: (a) => <OutcomeBar {...a} />,
  emptyState: (a) => <EmptyState {...a} />,
  progress: ({ p, id }) => {
    const max = Number(p.max) > 0 ? Number(p.max) : 100;
    const value = Math.max(0, Math.min(max, Number(p.value) || 0));
    return <Progress {...id} className="lk-enter" value={value} max={max} variant={p.variant} size={p.size} />;
  },
  alert: ({ p, id, kids }) => <Alert {...id} className="lk-enter m-0" variant={p.variant} size={p.size} title={p.title}>{kids}</Alert>,
  skeleton: ({ p, id }) => {
    const n = Math.max(1, Math.min(6, Math.round(Number(p.lines) || 1)));
    return (
      <div {...id} className="lk-enter flex w-full flex-col gap-2">
        {Array.from({ length: n }, (_, i) => <Skeleton key={i} className={cn('h-4', i === n - 1 && n > 1 ? 'w-2/3' : 'w-full')} />)}
      </div>
    );
  },

  // ---------------------------------------------------------------- inputs
  button: ({ p, id, kids, on }) => (
    <Button
      {...id}
      // Bytes' lg size has a typo (text-[0,875rem]) that leaves its font size unset; text-sm stands in.
      className={cn('lk-enter self-start', p.size === 'lg' && 'text-sm')}
      variant={p.variant} size={p.size} disabled={!!p.disabled}
      leftIcon={iconFor(p.icon) ? <Glyph name={p.icon} /> : undefined}
      rightIcon={iconFor(p.iconRight) ? <Glyph name={p.iconRight} /> : undefined}
      onClick={() => on(p.onClick)?.()}
    >
      {kids}
    </Button>
  ),
  toggle: ({ p, id, on }) => (
    <Toggle {...id} className="lk-enter self-start" variant={p.variant} size={p.size} pressed={!!p.pressed}
      aria-label={p.label ?? p.icon ?? 'Toggle'} onPressedChange={(v) => on(p.onChange)?.(v)}>
      <Glyph name={p.icon} />{p.label}
    </Toggle>
  ),
  toggleGroup: ({ p, id, on }) => {
    const opts = options(p.options);
    const change = on(p.onChange);
    const group = p.multiple
      ? { type: 'multiple', value: Array.isArray(p.value) ? p.value.map(String) : [], onValueChange: (v) => change?.(v) }
      : { type: 'single', value: p.value == null ? '' : String(p.value), onValueChange: (v) => { if (v) change?.(v); } };
    return (
      <ToggleGroup {...id} className="lk-enter" variant={p.variant} size={p.size} {...group}>
        {opts.map((o) => <ToggleGroupItem key={o.value} value={o.value}><Glyph name={o.icon} />{o.label}</ToggleGroupItem>)}
      </ToggleGroup>
    );
  },
  tabs: ({ p, id, on }) => (
    <Tabs {...id} className="lk-enter" value={p.value ?? undefined} onValueChange={(v) => on(p.onChange)?.(v)}>
      <TabsList variant={p.variant}>{options(p.options).map((o) => <TabsTrigger key={o.value} value={o.value}>{o.label}</TabsTrigger>)}</TabsList>
    </Tabs>
  ),
  checkbox: ({ p, node, id, on }) => {
    const fid = `lk-${node.id}`;
    return (
      <div {...id} className="lk-enter flex items-start gap-2.5">
        <Checkbox id={fid} className="mt-0.5" checked={!!p.checked} disabled={!!p.disabled} onCheckedChange={(v) => on(p.onChange)?.(v === true)} />
        <div className="flex flex-col gap-0.5">
          <Label htmlFor={fid} className="text-fg1 text-sm font-normal">{p.label}</Label>
          {p.description && <span className="text-fg3 text-xs">{p.description}</span>}
        </div>
      </div>
    );
  },
  radioGroup: ({ p, node, id, on }) => (
    <RadioGroup {...id} className="lk-enter" value={p.value ?? undefined} onValueChange={(v) => on(p.onChange)?.(v)}>
      {options(p.options).map((o) => (
        <div key={o.value} className="flex items-center gap-2.5">
          <RadioGroupItem id={`lk-${node.id}-${o.value}`} value={o.value} />
          <Label htmlFor={`lk-${node.id}-${o.value}`} className="text-fg1 text-sm font-normal">{o.label}</Label>
        </div>
      ))}
    </RadioGroup>
  ),
  switch: ({ p, id, on }) => (
    <label {...id} className="lk-enter text-fg1 inline-flex items-center gap-2 text-sm">
      <Switch checked={!!p.checked} onCheckedChange={(v) => on(p.onChange)?.(v)} />
      {p.label}
    </label>
  ),
  slider: ({ p, id, on }) => {
    const min = p.min ?? 0, max = p.max ?? 100;
    const value = p.value ?? min;
    return (
      <div {...id} className="lk-enter flex w-full items-center gap-4">
        <Slider aria-label="Value" min={min} max={max} step={p.step ?? 1} value={[value]} onValueChange={(v) => on(p.onChange)?.(v[0])} />
        <output className="text-fg3 min-w-[3ch] text-right font-mono text-sm tabular-nums">{value}</output>
      </div>
    );
  },
  select: ({ p, id, on }) => (
    <span {...id} className="lk-enter inline-flex">
      <Select value={p.value || undefined} onValueChange={(v) => on(p.onChange)?.(v)}>
        <SelectTrigger className="min-w-40"><SelectValue placeholder={p.placeholder ?? 'Choose…'} /></SelectTrigger>
        <SelectContent>{options(p.options).map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
      </Select>
    </span>
  ),
  input: ({ p, node, id, on }) => (
    <Field id={id} label={p.label} fid={`lk-${node.id}`}>
      <Input id={`lk-${node.id}`} type={p.type} size={p.size} value={p.value ?? ''} placeholder={p.placeholder} onChange={(e) => on(p.onChange)?.(e.target.value)} />
    </Field>
  ),
  textarea: ({ p, node, id, on }) => (
    <Field id={id} label={p.label} fid={`lk-${node.id}`}>
      <Textarea id={`lk-${node.id}`} rows={Math.max(1, Math.min(12, Math.round(p.rows ?? 3)))} value={p.value ?? ''} placeholder={p.placeholder} onChange={(e) => on(p.onChange)?.(e.target.value)} />
    </Field>
  ),
  calendar: ({ p, id, on }) => {
    const change = on(p.onChange);
    if (p.mode === 'range') {
      const v = p.value && typeof p.value === 'object' ? p.value : {};
      const selected = { from: toDate(v.from), to: toDate(v.to) };
      return (
        <div {...id} className="lk-enter border-separator1 self-start rounded-lg border">
          <Calendar mode="range" selected={selected} defaultMonth={selected.from} onSelect={(r) => change?.({ from: toIso(r?.from), to: toIso(r?.to) })} />
        </div>
      );
    }
    const selected = toDate(p.value);
    return (
      <div {...id} className="lk-enter border-separator1 self-start rounded-lg border">
        <Calendar mode="single" selected={selected} defaultMonth={selected} onSelect={(d) => change?.(toIso(d))} />
      </div>
    );
  },

  // ---------------------------------------------------------------- server-defined (AsyncImage arrives as an image node)
  image: ({ node, id }) => {
    const p = node.props;
    return (
      <div {...id} className={cn('lk-enter relative w-full overflow-hidden rounded-lg', !p.src && 'dot-matrix-shimmer')} style={{ aspectRatio: p.aspectRatio ? String(p.aspectRatio).replace(':', ' / ') : '4 / 3', maxWidth: p.maxWidth }}>
        {p.src ? <img className="lk-fade block size-full object-cover" src={p.src} alt={p.alt ?? ''} /> : <span className="text-fg3 absolute bottom-2 left-3 text-xs">Searching for an image…</span>}
      </div>
    );
  },
};
export const RENDERED_TYPES = Object.keys(RENDER);

function Field({ id, label, fid, children }) {
  return (
    <div {...id} className="lk-enter flex w-full max-w-md flex-col gap-1.5">
      {label && <Label htmlFor={fid} className="text-fg2 text-sm">{label}</Label>}
      {children}
    </div>
  );
}

export function NodeView({ node, ctx }) {
  if (node.type === 'text' && node.text != null) return <span data-node-id={node.id} className="lk-fade">{node.text}</span>;
  const render = RENDER[node.type];
  if (!render) return null; // not in the warehouse: refused
  const kids = node.children.map((c) => <NodeView key={c.id} node={c} ctx={ctx} />);
  const on = (ticket) => (ticket && ticket.fn ? (...args) => ctx.invoke(ticket.fn, args) : undefined);
  return render({ p: sanitize(node.type, node.props), node, id: { 'data-node-id': node.id }, kids, on });
}
