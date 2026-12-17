/*
 * The gallery: every component and every variant, as one DIL program.
 * Generated from the catalog, so a new component or variant shows up here
 * (and in the tests that compile this) without anyone remembering to add it.
 */
import { CATALOG, GROUPS } from './catalog.js';

const q = (v) => (typeof v === 'string' ? `"${v}"` : `{${v}}`);
const row = (items) => `<box direction="row" gap={2} wrap align="center">\n${items.map((i) => '  ' + i).join('\n')}\n</box>`;
const label = (s) => `<text size="xs" caps tone="fg3">${s}</text>`;

// Rows that spell out each variant and size next to each other.
const VARIANT_ROWS = {
  button: (p) => [
    row(p.variant.enum.map((v) => `<button variant=${q(v)}>${v}</button>`)),
    row(p.size.enum.map((s) => `<button variant="primary" size=${q(s)} icon="sparkles">size ${s}</button>`)),
    row([`<button icon="play">Icon left</button>`, `<button iconRight="arrow-right">Icon right</button>`, `<button disabled>Disabled</button>`]),
  ],
  badge: (p) => [row(p.variant.enum.map((v) => `<badge variant=${q(v)}>${v}</badge>`)), row(p.size.enum.map((s) => `<badge variant="accent" size=${q(s)}>${s}</badge>`))],
  status: (p) => [row(p.status.enum.map((v) => `<status status=${q(v)} label=${q(v)}/>`))],
  progress: (p) => p.variant.enum.map((v, i) => `<progress value={${30 + i * 20}} max={100} variant=${q(v)}/>`),
  alert: (p) => p.variant.enum.map((v) => `<alert variant=${q(v)} title=${q(v[0].toUpperCase() + v.slice(1))}>An ${v} callout.</alert>`),
  tabs: (p) => p.variant.enum.map((v) => `<tabs variant=${q(v)} value="a" options={[{ value: "a", label: "${v}" }, { value: "b", label: "Second" }, { value: "c", label: "Third" }]}/>`),
  toggle: (p) => [row(p.variant.enum.flatMap((v) => p.size.enum.map((s) => `<toggle variant=${q(v)} size=${q(s)} pressed={${s === 'lg'}} icon="mic" label="${v} ${s}"/>`)))],
  toggleGroup: (p) => p.variant.enum.map((v) => `<toggleGroup variant=${q(v)} value="b" options={[{ value: "a", label: "One" }, { value: "b", label: "Two" }, { value: "c", label: "Three" }]}/>`),
  item: (p) => p.variant.enum.map((v) => `<item variant=${q(v)} icon="robot" title="${v} item" description="Bytes Item, ${v} variant"><button size="sm">Open</button></item>`),
  avatar: (p) => [row(p.color.enum.map((c, i) => `<avatar name="${'ABCDEFGHI'[i]}" color=${q(c)}/>`)), row(p.size.enum.map((s) => `<avatar name="Ada" size=${q(s)}/>`))],
  icon: (p) => [row(p.name.enum.map((n) => `<icon name=${q(n)}/>`))],
  title: (p) => p.size.enum.map((s) => `<title size=${q(s)}>Title ${s}</title>`),
  text: (p) => [...p.tone.enum.map((t) => `<text size="sm" tone=${q(t)}>tone ${t}</text>`), '<text mono>mono 1,204 ms</text>', '<text size="xs" caps>caps label</text>'],
};

// More programs per component, beyond its catalog example: the options a single example can't
// show at once. The components page draws each as its own program; the tests compile them.
const T0 = Date.UTC(2026, 9, 20, 0, 0);
const rows = (n, stepH, f) => '[' + Array.from({ length: n }, (_, i) => `{ t: "${new Date(T0 + i * stepH * 3600_000).toISOString().slice(0, 16)}", ${f(i)} }`).join(', ') + ']';
export const MORE_EXAMPLES = {
  lineChart: [
    `<lineChart summaries={{ "Total sessions": 2840, "With agents": 1790, "With telephony": 610 }} fill={["Total sessions"]} order={["Total sessions", "With agents", "With telephony"]} data={${rows(14, 12, (i) => `"Total sessions": ${180 + ((i * 37) % 60)}, "With agents": ${110 + ((i * 29) % 40)}, "With telephony": ${30 + ((i * 17) % 25)}`)}}/>`,
    `<lineChart unit="ms" colors={{ p95: "chartModerate" }} markers={[{ t: "2026-10-21T12:00", label: "v42" }, { t: "2026-10-23T06:00", label: "v43" }]} referenceLine={{ label: "SLA", value: 1500 }} data={${rows(14, 12, (i) => `p50: ${620 + ((i * 41) % 120) + (i > 6 && i < 10 ? 300 : 0)}, p95: ${1100 + ((i * 53) % 220) + (i > 6 && i < 10 ? 600 : 0)}`)}}/>`,
  ],
  histogram: [
    `<histogram trend summary={1284} stacked data={${rows(12, 2, (i) => `Inbound: ${40 + ((i * 29) % 60)}, Outbound: ${12 + ((i * 17) % 30)}`)}}/>`,
    `<histogram stacked valueLabels colors={{ Error: "chartSerious", Warn: "chartModerate", Info: "chart1" }} order={["Info", "Warn", "Error"]} unavailableBefore={{ t: "2026-10-20T06:00", label: "Outside retention" }} markers={[{ t: "2026-10-20T16:00", label: "v41" }]} data={${rows(12, 2, (i) => `Info: ${30 + ((i * 13) % 20)}, Warn: ${4 + ((i * 7) % 6)}, Error: ${(i * 5) % 4}`)}}/>`,
  ],
  distribution: [
    '<distribution variant="bars" unit="count" segments={[{ name: "Frankfurt", value: 410 }, { name: "Mumbai", value: 262 }, { name: "Oregon", value: 820 }, { name: "São Paulo", value: 96 }, { name: "Virginia", value: 1310 }]}/>',
    '<distribution size="lg" unit="seconds" segments={[{ name: "Standard", value: 182000 }, { name: "Agent", value: 160400 }, { name: "SIP", value: 52300 }, { name: "Egress", value: 8100 }]}/>',
  ],
  tile: [
    `<tiles>\n  <tile width="1/4" height="sm" label="Room name"><stat value="support-room-8812" size="sm"/></tile>\n  <tile width="1/4" height="sm" label="Started at"><stat value="2026-10-27T09:14:03Z" unit="time"/></tile>\n  <tile width="1/4" height="sm" label="Duration"><stat value={252} unit="seconds"/></tile>\n  <tile width="1/4" height="sm" label="Status"><status value="active" domain="session"/></tile>\n  <tile width="1/3" label="Total upstream" info="Bytes sent to LiveKit in the selected range."><stat value={182000000000} unit="bytes"/></tile>\n  <tile width="1/3" label="Platforms"><distribution segments={[{ name: "Web", value: 0.61 }, { name: "iOS", value: 0.22 }, { name: "Android", value: 0.17 }]} unit="percent"/></tile>\n  <tile width="1/3" label="Top countries"><distribution variant="list" segments={[{ name: "United States", value: 4120 }, { name: "India", value: 1730 }, { name: "Germany", value: 904 }, { name: "Brazil", value: 611 }, { name: "Japan", value: 402 }]}/></tile>\n  <tile width="full" height="auto" label="Calls"><table columns={[{ key: "id", label: "Call ID", format: "code" }, { key: "status", label: "Status", format: "status", domain: "call" }, { key: "duration", label: "Duration", format: "duration" }]} rows={[{ id: "SCL_x8Kq2", status: "completed", duration: 252 }, { id: "SCL_4hTr9", status: "failed", duration: 3 }]}/></tile>\n  <tile width="1/2" label="No data yet"><lineChart data={[]}/></tile>\n  <tile width="1/2" label="Calls by outcome"><distribution variant="bar" segments={[{ name: "Completed", value: 812 }, { name: "Failed", value: 41 }, { name: "Transferred", value: 96 }]}/></tile>\n</tiles>`,
  ],
  table: [
    '<table columns={[{ key: "id", label: "Egress", format: "code" }, { key: "type", label: "Type", format: "kind", domain: "egress" }, { key: "status", label: "Status", format: "status", domain: "egress" }, { key: "started", label: "Started", format: "ago" }, { key: "size", label: "Size", format: "bytes" }, { key: "tags", label: "Tags", format: "tags" }]} rows={[{ id: "EG_7Hq2kLm", type: "room_composite", status: "EGRESS_COMPLETE", started: "2026-10-26T18:00:00Z", size: 482000000, tags: ["support", "recorded"] }, { id: "EG_3pZr8Wd", type: "track", status: "EGRESS_LIMIT_REACHED", started: "2026-10-27T02:10:00Z", size: 12000000, tags: "qa" }, { id: "EG_k2Lx0Ab", type: "web", status: "EGRESS_ACTIVE", started: "2026-10-27T05:30:00Z", size: null, tags: [] }]}/>',
    '<table columns={[{ key: "identity", label: "Participant" }, { key: "kind", label: "Kind", format: "kind", domain: "participant" }, { key: "features", label: "Features", format: "features" }, { key: "load", label: "Load", format: "meter" }, { key: "share", label: "Share", format: "percent" }, { key: "level", label: "Level", format: "level" }]} rows={[{ identity: "caller-8812", kind: "sip", features: ["SIP"], load: 0.42, share: 0.31, level: "info" }, { identity: "support-agent", kind: "agent", features: ["Agents", "Egress"], load: 0.93, share: 0.69, level: "error" }]}/>',
  ],
  status: [
    '<box direction="row" gap={4} wrap align="center">\n  <status value="Running" domain="agent"/>\n  <status value="CrashLoop" domain="agent"/>\n  <status value="full" domain="worker"/>\n  <status value="ENDPOINT_PUBLISHING" domain="ingress"/>\n  <status value="released" domain="number"/>\n  <status value="completed" domain="call" variant="badge"/>\n  <status value="Degraded"/>\n</box>',
  ],
  meter: ['<box gap={4}>\n  <meter label="Storage" value={3200000000} max={4000000000} unit="bytes"/>\n  <meter label="Inference quota" value={0.97} labels="percent"/>\n  <meter value={12} max={100} labels="value"/>\n</box>'],
  StatTile: ['<tiles>\n  <StatTile width="1/4" label="Agents deployed" value={6}/>\n  <StatTile width="1/4" label="Concurrent sessions" value={14} info="Sessions running right now."/>\n  <StatTile width="1/4" label="Calls" value={1204} delta="+12%"/>\n  <StatTile width="1/4" label="Errors" value={0.004} unit="percent" delta="+3%" deltaTone="serious"/>\n</tiles>'],
  emptyState: ['<emptyState description="No calls in the last 24 hours."/>'],
};

export function gallerySource() {
  const out = ['# Component gallery', 'Every component in the catalog, with every variant. Generated from the catalog.'];
  for (const group of GROUPS) {
    out.push(`## ${group}`);
    for (const [tag, e] of Object.entries(CATALOG)) {
      if (e.group !== group || !e.example) continue;
      out.push(label(tag));
      out.push(e.example);
      if (VARIANT_ROWS[tag]) out.push(...VARIANT_ROWS[tag](e.props));
      out.push('<separator/>');
    }
  }
  return out.join('\n');
}
