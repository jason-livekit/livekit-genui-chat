/*
 * The catalog: one entry per component, and the only place its contract lives.
 *   The model's instructions are generated from it (docs, props, examples).
 *   The compiler validates against it (unknown tags, props, literal values).
 *   The renderer cleans every prop through it (sanitize) before drawing.
 * Tests check the other direction: every entry is drawn by the renderer, every
 * allowed value exists in Bytes, every example compiles cleanly.
 *
 * Props are Bytes design tokens, not raw CSS. Spec fields:
 *   enum      allowed values (the first is the default unless `default` says otherwise)
 *   type      'string' | 'number' | 'boolean' | 'array' | 'any'
 *   space     spacing step 0–8
 *   fn        an event handler
 *   doc       a note for the model
 *
 * kind:
 *   primitive  drawn directly by the renderer with a Bytes component
 *   server     resolved by the server, data patched into appData later
 *   composite  pre-written in DIL (see ./composites), the model only fills slots
 * interactive: left out of the plain-text fallback (it means nothing without the UI)
 * inline:      sits inside a line of text
 */
import { ALIGN, CHART_HEIGHT, CHART_UNITS, COLUMNS, DECORATOR_COLOR, ICONS, ICON_SIZE, JUSTIFY, RADIUS, SURFACE, TEXT_SIZE, TILE_WIDTH, TITLE, TONE, WEIGHT } from '../renderer/tokens.js';
import { CELL_FORMATS, KIND_DOMAINS, STATUS_DOMAINS } from '../renderer/cells.js';

export { ICONS };
const SPACE = { space: true };
const keys = (map) => Object.keys(map).map((k) => (/^\d+$/.test(k) ? Number(k) : k));
const ICON = { enum: Object.keys(ICONS), default: undefined, doc: 'icon name' };
const OFF = { default: undefined }; // optional modifier: absent unless the model sets it
const OPTIONS = { type: 'array', doc: '[{ value, label }]' };
// shared by the Cloud dashboard charts
const UNIT = { enum: Object.keys(CHART_UNITS), doc: 'formats axes and tooltips; percent takes fractions (0.75 = 75%)' };
const HEIGHT = { enum: Object.keys(CHART_HEIGHT) };
const ROWS = { type: 'array', doc: '[{ t: "2026-10-16T09:00", SeriesA: 12, SeriesB: 3 }]: t is an ISO time, every other key is a series' };
const REFERENCE = { type: 'any', doc: '{ label, value }: a dashed target line, like an SLO' };
const T0 = Date.UTC(2026, 9, 16, 0, 0);
const hourly = (n, f) => '[' + Array.from({ length: n }, (_, i) => `{ t: "${new Date(T0 + i * 3600_000).toISOString().slice(0, 16)}", ${f(i)} }`).join(', ') + ']';
const daily = (n, f) => '[' + Array.from({ length: n }, (_, i) => `{ t: "${new Date(T0 + i * 86400_000).toISOString().slice(0, 10)}", ${f(i)} }`).join(', ') + ']';
// shared by the Cloud dashboard parts
const UNIT_WORD = { type: 'string', doc: 'count | ms | seconds | percent | bytes | bps | fps format the number the way the Cloud dashboard does (percent takes fractions); any other word is shown after it' };
const WIDTH = { enum: keys(TILE_WIDTH), default: '1/2', doc: 'its share of a <tiles> row' };
const SERIES_COLORS = { type: 'any', doc: '{ SeriesName: "chart1" … "chart8" | "chartSuccess" | "chartModerate" | "chartSerious" }: pin a series to a colour' };
const MARKERS = { type: 'array', doc: '[{ t, label }]: dashed vertical lines with a label, like a deploy' };
const ORDER = { type: 'array', doc: 'series names in draw and legend order' };
const FORMAT_DOC = `format: ${CELL_FORMATS.join(' | ')}`;

export const GROUPS = ['Layout', 'Text', 'Data', 'Charts', 'Feedback', 'Inputs'];

export const CATALOG = {
  // ---------------------------------------------------------------- layout
  box: {
    kind: 'primitive', group: 'Layout',
    doc: 'Flex container. Column by default.',
    props: {
      direction: { enum: ['column', 'row'] },
      gap: SPACE,
      padding: SPACE,
      border: { type: 'boolean' },
      surface: { enum: keys(SURFACE), ...OFF },
      radius: { enum: keys(RADIUS), default: 'lg' },
      align: { enum: keys(ALIGN), ...OFF },
      justify: { enum: keys(JUSTIFY), ...OFF },
      wrap: { type: 'boolean' },
    },
    example: '<box direction="row" gap={2} align="center" border padding={3} radius="lg">\n  <icon name="robot" tone="accent"/>\n  <text size="sm">Support agent</text>\n</box>',
  },
  grid: {
    kind: 'primitive', group: 'Layout',
    doc: 'Equal-width columns that stack on narrow screens.',
    props: { columns: { enum: keys(COLUMNS), default: 2 }, gap: SPACE },
    example: '<grid columns={3} gap={3}>\n  <StatTile label="Sessions" value="86"/>\n  <StatTile label="P95" value="640" unit="ms"/>\n  <StatTile label="Errors" value="0.4" unit="%"/>\n</grid>',
  },
  tiles: {
    kind: 'primitive', group: 'Layout',
    doc: 'The Cloud dashboard grid: a 12-column row of <tile> and <StatTile> children, each taking the share its width says (1/4, 1/3, 1/2, 2/3, 3/4, full). Use it for any dashboard-style answer. Stacks on narrow screens.',
    props: {},
    example: `<tiles>\n  <StatTile width="1/3" label="Total calls" value={1284}/>\n  <StatTile width="1/3" label="Total call duration" value={322140} unit="seconds"/>\n  <StatTile width="1/3" label="Average call duration" value={251} unit="seconds"/>\n  <tile width="1/2" label="Active calls" info="Concurrent SIP calls, inbound and outbound.">\n    <lineChart trend summary={14} data={${hourly(12, (i) => `Calls: ${6 + ((i * 7) % 11)}`)}}/>\n  </tile>\n  <tile width="1/2" label="Calls with issues" info="Calls that ended with an error.">\n    <lineChart trend summary={3} data={${hourly(12, (i) => `Calls: ${(i * 5) % 3}`)}}/>\n  </tile>\n</tiles>`,
  },
  tile: {
    kind: 'primitive', group: 'Layout',
    doc: 'A Cloud dashboard tile: a bordered panel with a caps label and an ⓘ note (info), holding one chart, number, list or table. A chart inside fills it edge to edge. height: md a compact chart (no axes), lg a full chart with axes, sm one line (a number or ID), auto fits its content (tables, lists). Put tiles in <tiles>.',
    props: { label: { type: 'string' }, info: { type: 'string', doc: 'the ⓘ note: what the figure counts' }, width: WIDTH, height: { enum: ['md', 'sm', 'lg', 'auto'] } },
    example: `<tile label="Data transfer" info="Upstream and downstream bandwidth." height="lg">\n  <lineChart unit="bytes" data={${hourly(12, (i) => `Upstream: ${(2 + ((i * 3) % 5)) * 1e8}, Downstream: ${(6 + ((i * 5) % 7)) * 1e8}`)}}/>\n</tile>`,
  },
  separator: { kind: 'primitive', group: 'Layout', doc: 'Hairline divider.', props: {}, example: '<separator/>' },
  card: {
    kind: 'primitive', group: 'Layout',
    doc: 'Bytes Card: a titled panel with an optional description. Children go in its body.',
    props: { title: { type: 'string' }, description: { type: 'string' } },
    example: '<card title="Phone agent" description="Inbound support line">\n  <text size="sm">Answers in under a second, around the clock.</text>\n</card>',
  },
  accordion: {
    kind: 'primitive', group: 'Layout',
    doc: 'Stacked sections that open and close. Children must be <accordionItem>.',
    props: { multiple: { type: 'boolean', doc: 'let several sections be open at once' } },
    example: '<accordion>\n  <accordionItem title="What does STT cost?"><text size="sm">Billed per minute of audio.</text></accordionItem>\n  <accordionItem title="Can I bring my own model?"><text size="sm">Yes, through a plugin.</text></accordionItem>\n</accordion>',
  },
  accordionItem: {
    kind: 'primitive', group: 'Layout',
    doc: 'One section of an <accordion>: title is the heading, children are the content.',
    props: { title: { type: 'string' } },
  },

  // ---------------------------------------------------------------- text
  title: {
    kind: 'primitive', group: 'Text',
    doc: 'Heading. Markdown # / ## / ### map here.',
    props: { size: { enum: keys(TITLE), default: 'lg' } },
    example: '<title size="md">Latency by stage</title>',
  },
  text: {
    kind: 'primitive', group: 'Text',
    doc: 'Paragraph. Plain Markdown lines map here.',
    props: {
      size: { enum: keys(TEXT_SIZE), default: 'base' },
      tone: { enum: keys(TONE), default: 'fg1' },
      weight: { enum: keys(WEIGHT), ...OFF },
      mono: { type: 'boolean', doc: 'CommitMono, for numbers and identifiers' },
      caps: { type: 'boolean', doc: 'mono caps label style' },
    },
    example: '<text size="sm" tone="fg3">Values below are example data.</text>',
  },
  bold: { kind: 'primitive', group: 'Text', inline: true, doc: '**bold** inside text.', props: {} },
  code: { kind: 'primitive', group: 'Text', inline: true, doc: '`inline code` inside text.', props: {} },
  codeblock: {
    kind: 'primitive', group: 'Text',
    doc: 'A block of code or config, in CommitMono. Children are the code text.',
    props: {},
    example: '<codeblock>lk agent create --name support</codeblock>',
  },
  link: {
    kind: 'primitive', group: 'Text', inline: true,
    doc: 'A link that opens in a new tab. Only https:// addresses; anything else shows as plain text.',
    props: { href: { type: 'string' }, variant: { enum: ['primary', 'secondary'] } },
    example: '<text size="sm">Read the <link href="https://docs.livekit.io">docs</link>.</text>',
  },
  kbd: {
    kind: 'primitive', group: 'Text', inline: true,
    doc: 'A keyboard key.',
    props: { size: { enum: ['md', 'sm'] } },
    example: '<text size="sm">Press <kbd>Esc</kbd> to hang up.</text>',
  },
  icon: {
    kind: 'primitive', group: 'Text', interactive: true,
    doc: 'Bytes icon by name.',
    props: { name: { ...ICON, default: 'info' }, tone: { enum: keys(TONE), default: 'fg2' }, size: { enum: keys(ICON_SIZE), default: 'md' } },
    example: '<icon name="mic" tone="accent"/>',
  },
  avatar: {
    kind: 'primitive', group: 'Text', interactive: true,
    doc: 'Initial of a person or agent on a coloured square.',
    props: {
      name: { type: 'string' },
      size: { enum: ['md', 'sm', 'lg'] },
      color: { enum: ['cyan', 'purple', 'blue', 'green', 'violet', 'yellow', 'amber', 'orange', 'red'] },
    },
    example: '<avatar name="Ada" color="violet"/>',
  },

  // ---------------------------------------------------------------- data
  table: {
    kind: 'primitive', group: 'Data', interactive: true,
    doc: `A data table, like the Cloud dashboard's lists of calls, sessions, egresses or agents. columns: [{ key, label, align, format, domain, unit }]; rows: objects keyed by column key. Each column reads its values in its ${FORMAT_DOC}. time takes an ISO time (shown as a timecode), ago an ISO time ("2 hours ago"), duration seconds (unit: "ms" for milliseconds), phone an E.164 number, status a raw state with domain ${STATUS_DOMAINS.join(' | ')}, kind a category with domain ${KIND_DOMAINS.filter((d) => d !== 'level').join(' | ')}, level a log level, sipCode "486" or "486 Busy Here", tags and features a list, meter a 0–1 load. Number columns right-align on their own.`,
    props: { columns: { type: 'array' }, rows: { type: 'array' }, caption: { type: 'string' } },
    example: '<table columns={[{ key: "id", label: "Call ID", format: "code" }, { key: "direction", label: "Direction", format: "direction" }, { key: "from", label: "From", format: "phone" }, { key: "status", label: "Status", format: "status", domain: "call" }, { key: "started", label: "Started at", format: "time" }, { key: "duration", label: "Duration", format: "duration" }, { key: "sip", label: "SIP", format: "sipCode" }]} rows={[{ id: "SCL_x8Kq2", direction: "inbound", from: "+14155550123", status: "completed", started: "2026-10-27T09:14:03Z", duration: 252, sip: 200 }, { id: "SCL_4hTr9", direction: "outbound", from: "+442071838750", status: "failed", started: "2026-10-27T09:02:41Z", duration: 3, sip: 486 }, { id: "SCL_m2Pq7", direction: "inbound", from: "+14155550199", status: "active", started: "2026-10-27T09:20:11Z", duration: 61, sip: 200 }]}/>',
  },
  item: {
    kind: 'primitive', group: 'Data',
    doc: 'A list row: icon, title, description, and children as actions on the right.',
    props: {
      title: { type: 'string' },
      description: { type: 'string' },
      icon: ICON,
      variant: { enum: ['default', 'outline', 'muted'] },
      size: { enum: ['default', 'sm', 'xs'] },
    },
    example: '<item variant="outline" icon="phone" title="+1 415 555 0100" description="Inbound trunk">\n  <button size="sm">Edit</button>\n</item>',
  },
  stat: {
    kind: 'primitive', group: 'Data',
    doc: 'A big number the Cloud dashboard way: the figure in accent blue with its unit smaller beside it. In a <tile> it fills the tile (one line in a sm tile). value: a number, text, an ISO time with unit "time", or { count, total } for "149 / 150". For a labelled metric in a row of metrics use <StatTile>.',
    props: { label: { type: 'string' }, value: { type: 'any' }, unit: { ...UNIT_WORD, doc: UNIT_WORD.doc + '; "time" reads an ISO time' }, size: { enum: ['lg', 'sm'], doc: 'sm: one plain line' } },
    example: '<box direction="row" gap={6} wrap>\n  <stat label="Total upstream" value={1240000000000} unit="bytes"/>\n  <stat label="Concurrent connections" value={{ count: 149, total: 150 }}/>\n  <stat label="Average room duration" value={1835} unit="seconds"/>\n</box>',
  },
  StatTile: {
    kind: 'primitive', group: 'Data',
    doc: 'One headline metric as a Cloud dashboard stat tile: caps label with ⓘ, the value, and how it moved. value: a number (formatted with unit) or text. delta: { change: 0.12, worseWhen: "down", caption: "vs prev 7d" }, where change is a signed ratio (0.12 = 12% up) and worseWhen says which way is bad: "up" for costs, errors and waiting times, "down" for traffic, "neither" for a plain total. A string like "+12%" works too. Put a row of them in <tiles>.',
    props: {
      label: { type: 'string' },
      value: { type: 'any' },
      unit: UNIT_WORD,
      delta: { type: 'any', doc: '{ change, worseWhen, caption } or "+12%"' },
      deltaTone: { enum: ['success', 'moderate', 'serious', 'fg3'], default: undefined, doc: 'for a string delta: success = this move is good, moderate or serious = bad' },
      caption: { type: 'string', doc: 'a second line under the value' },
      info: { type: 'string', doc: 'the ⓘ note' },
      emptyLabel: { type: 'string', doc: 'shown when there is no value' },
      width: { ...WIDTH, default: '1/3' },
    },
    example: '<tiles>\n  <StatTile width="1/3" label="Total sessions" value={12408} info="Sessions in the last 7 days." delta={{ change: 0.12, worseWhen: "down", caption: "vs prev 7d" }}/>\n  <StatTile width="1/3" label="Avg reply time" value={812} unit="ms" delta={{ change: -0.08, worseWhen: "up", caption: "vs prev 7d" }}/>\n  <StatTile width="1/3" label="Interrupted rate" value={0.061} unit="percent" delta={{ change: 0.21, worseWhen: "up", caption: "vs prev 7d" }}/>\n</tiles>',
  },
  fields: {
    kind: 'primitive', group: 'Data',
    doc: `Labelled values in a row, like the top of a Cloud detail page (a call, a session, an egress). items: [{ label, value, ${FORMAT_DOC.replace('format: ', 'format (')}), domain, unit, copy, info }]; copy adds a copy button, info an ⓘ note. Formats are the same as table columns.`,
    props: { items: { type: 'array' } },
    example: '<fields items={[{ label: "Call ID", value: "SCL_x8Kq2", copy: true }, { label: "Status", value: "failed", format: "status", domain: "call", info: "Ended with 486 Busy Here" }, { label: "From", value: "+14155550123", format: "phone" }, { label: "Duration", value: 252, format: "duration" }, { label: "SIP response", value: 486, format: "sipCode" }]}/>',
  },
  eventList: {
    kind: 'primitive', group: 'Data',
    doc: 'Recurring problems or log events, one row each, like the Cloud dashboard issues list: severity, message, first and last seen, how many, and a small bar trend. items: [{ level: "error" | "warn" | "info" | "debug" | "fatal", message, tag, spiking, firstSeen, lastSeen, count, buckets: [counts over time] }].',
    props: { items: { type: 'array' }, empty: { type: 'string', doc: 'what to say when there are no items' } },
    example: '<eventList items={[{ level: "error", tag: "stt", spiking: true, message: "STT stream closed: deadline exceeded after 5000 ms", firstSeen: "2026-10-26T08:00:00Z", lastSeen: "2026-10-26T23:10:00Z", count: 42, buckets: [0, 1, 0, 2, 1, 0, 3, 12, 9, 6, 4, 4] }, { level: "warn", tag: "llm", message: "Function tool lookup_order took longer than 3 s", firstSeen: "2026-10-25T14:00:00Z", lastSeen: "2026-10-26T22:41:00Z", count: 118, buckets: [8, 10, 9, 12, 11, 9, 10, 8, 12, 11, 9, 9] }]}/>',
  },
  deploymentCard: {
    kind: 'primitive', group: 'Data',
    doc: 'One deployed agent as the Cloud dashboard card: name and ID, its type (cloud, builder, self-hosted), a few figures, its status and when its version was deployed. metrics: [{ label, value }]; status is the raw deploy state ("Running", "Sleeping", "CrashLoop"); deployed is an ISO time.',
    props: {
      name: { type: 'string' }, agentId: { type: 'string' },
      type: { enum: ['cloud', 'builder', 'self-hosted'] },
      status: { type: 'string' }, metrics: { type: 'array' }, version: { type: 'string' }, deployed: { type: 'string' },
    },
    example: '<grid columns={2}>\n  <deploymentCard name="support-agent" agentId="CA_9fK2xQwL" status="Running" version="v42" deployed="2026-10-26T18:00:00Z" metrics={[{ label: "Concurrent sessions", value: 3 }, { label: "Region", value: "US East" }]}/>\n  <deploymentCard name="booking-agent" agentId="CA_h7Nn2Pz" type="builder" status="Sleeping" deployed="2026-10-20T11:30:00Z" metrics={[{ label: "Concurrent sessions", value: 0 }, { label: "Region", value: "EU Central" }]}/>\n</grid>',
  },

  // ---------------------------------------------------------------- charts (the LiveKit Cloud dashboard's own, from vendor/cloud)
  lineChart: {
    kind: 'primitive', group: 'Charts', interactive: true,
    doc: 'Time-series line chart from the Cloud dashboard: legend, crosshair, tooltips. A series named with "error" is drawn red. trend: compact tile style with a big summary number and no axes. summaries: one big total per series over the chart (the dashboard overview\'s hero chart). Inside a <tile> it fills the tile.',
    props: {
      data: ROWS, unit: UNIT, height: HEIGHT,
      stepped: { type: 'boolean', doc: 'step lines, for counts that change in jumps' },
      trend: { type: 'boolean' }, summary: { type: 'number', doc: 'the big number in trend style' },
      summaries: { type: 'any', doc: '{ SeriesName: total }: a big total per series above the chart, clickable to hide or isolate a series' },
      fill: { type: 'array', doc: 'series names drawn as a filled area' },
      colors: SERIES_COLORS, order: ORDER, markers: MARKERS, referenceLine: REFERENCE,
    },
    example: `<lineChart unit="ms" referenceLine={{ label: "SLO", value: 800 }} data={${hourly(12, (i) => `P50: ${520 + ((i * 37) % 90)}, P95: ${690 + ((i * 53) % 160)}`)}}/>`,
  },
  histogram: {
    kind: 'primitive', group: 'Charts', interactive: true,
    doc: 'Time-bucketed bars from the Cloud dashboard (volumes per hour or day). Same rows as lineChart. trend: a big summary number over the bars. unavailableBefore: { t, label } hatches the time before t (e.g. outside retention). Inside a <tile> it fills the tile.',
    props: {
      data: ROWS, unit: UNIT, height: HEIGHT, stacked: { type: 'boolean' },
      trend: { type: 'boolean' }, summary: { type: 'number', doc: 'the big number in trend style' },
      valueLabels: { type: 'boolean', doc: 'print each bucket\'s value above its bar' },
      unavailableBefore: { type: 'any', doc: '{ t, label }' },
      colors: SERIES_COLORS, order: ORDER, markers: MARKERS, referenceLine: REFERENCE,
    },
    example: `<histogram stacked data={${hourly(12, (i) => `Inbound: ${40 + ((i * 29) % 60)}, Outbound: ${12 + ((i * 17) % 30)}`)}}/>`,
  },
  barChart: {
    kind: 'primitive', group: 'Charts', interactive: true,
    doc: 'Bars by category from the Cloud dashboard. labels: category names; series: [{ name, values, color }] with one value per label (color optional: chart1 … chart8, chartSuccess, chartModerate, chartSerious).',
    props: { labels: { type: 'array' }, series: { type: 'array' }, unit: UNIT, height: HEIGHT, stacked: { type: 'boolean' }, valueLabels: { type: 'boolean', doc: 'print each value above its bar' }, referenceLine: REFERENCE },
    example: '<barChart unit="ms" valueLabels labels={["STT", "LLM", "TTS"]} series={[{ name: "P50", values: [140, 310, 120] }, { name: "P95", values: [220, 540, 190] }]}/>',
  },
  percentileChart: {
    kind: 'primitive', group: 'Charts', interactive: true,
    doc: 'Box plots from the Cloud dashboard (median, quartiles, tail percentiles, outlier dots), one column per stage or group. columns: [{ label, samples: [numbers] }]; give 20+ samples for a full box.',
    props: { columns: { type: 'array' }, unit: { ...UNIT, default: 'ms' }, height: HEIGHT },
    example: `<percentileChart columns={[{ label: "STT", samples: [${Array.from({ length: 24 }, (_, i) => 120 + ((i * 37) % 80) + (i === 23 ? 400 : 0)).join(', ')}] }, { label: "LLM", samples: [${Array.from({ length: 24 }, (_, i) => 260 + ((i * 53) % 190)).join(', ')}] }, { label: "TTS", samples: [${Array.from({ length: 24 }, (_, i) => 90 + ((i * 29) % 70)).join(', ')}] }]}/>`,
  },
  distribution: {
    kind: 'primitive', group: 'Charts', interactive: true,
    doc: 'How a whole splits into named parts, from the Cloud dashboard. segments: [{ name, value }]. variant: donut (shares), bars (one column per segment, sorted by name, e.g. calls per region), list (ranked rows #, name, value, e.g. top countries), bar (one segmented bar with a legend, in the given order, e.g. where a wait goes stage by stage; total adds a note at the end of the legend). Names like "failed" or "success" get their status colour.',
    props: {
      segments: { type: 'array' }, unit: UNIT,
      variant: { enum: ['donut', 'bars', 'list', 'bar'] },
      size: { enum: ['md', 'lg'], doc: 'donut size' },
      order: { enum: ['as-given', 'alphabetical'], doc: 'bar segment order' },
      total: { type: 'string', doc: 'bar: a note at the end of the legend, e.g. "average reply ~780 ms"' },
      height: { ...HEIGHT, doc: 'bars: chart height' },
    },
    example: '<distribution segments={[{ name: "Completed", value: 812 }, { name: "Transferred", value: 96 }, { name: "Dropped", value: 41 }]}/>\n<distribution variant="list" segments={[{ name: "United States", value: 4120 }, { name: "India", value: 1730 }, { name: "Germany", value: 904 }, { name: "Brazil", value: 611 }]}/>\n<distribution variant="bar" unit="ms" total="average reply ~780 ms" segments={[{ name: "End of turn", value: 120 }, { name: "LLM", value: 430 }, { name: "TTS", value: 160 }, { name: "Network", value: 70 }]}/>',
  },

  // ---------------------------------------------------------------- feedback
  badge: {
    kind: 'primitive', group: 'Feedback',
    doc: 'Short mono-caps label.',
    props: { variant: { enum: ['muted', 'accent', 'accent2', 'success', 'warning', 'error', 'fatal'] }, size: { enum: ['medium', 'large'] } },
    example: '<badge variant="success">Healthy</badge>',
  },
  status: {
    kind: 'primitive', group: 'Feedback',
    doc: `Status dot with a label. Either status + label as given, or value: a raw state string ("completed", "EGRESS_FAILED", "CrashLoop") read the way the Cloud dashboard reads it for its domain (${STATUS_DOMAINS.join(' | ')}), which picks the dot and the label. variant badge shows it as a badge; info adds a hover note.`,
    props: {
      status: { enum: ['default', 'success', 'warning', 'critical', 'accent', 'muted', 'pending'] }, label: { type: 'string' },
      value: { type: 'string', doc: 'a raw state to read for its domain' }, domain: { enum: STATUS_DOMAINS },
      variant: { enum: ['dot', 'badge'] }, info: { type: 'string' },
    },
    example: '<box direction="row" gap={4} wrap align="center">\n  <status status="success" label="Connected"/>\n  <status value="connecting" domain="call"/>\n  <status value="EGRESS_LIMIT_REACHED" domain="egress"/>\n  <status value="Sleeping" domain="agent"/>\n  <status value="passed" domain="eval" variant="badge"/>\n</box>',
  },
  decorator: {
    kind: 'primitive', group: 'Feedback', inline: true,
    doc: `A category label with a thin coloured bar, the way the Cloud dashboard marks kinds (participant kind, egress type, model type, log level). Either kind (${KIND_DOMAINS.join(' | ')}) + value, which picks the Cloud's colour, label and hover note, or color + your own words as children.`,
    props: { color: { enum: keys(DECORATOR_COLOR) }, kind: { enum: KIND_DOMAINS, default: undefined }, value: { type: 'string' } },
    example: '<box direction="row" gap={4} wrap>\n  <decorator kind="participant" value="agent"/>\n  <decorator kind="egress" value="room_composite"/>\n  <decorator kind="model" value="LLM"/>\n  <decorator kind="level" value="error"/>\n  <decorator color="chart3">Inbound trunk</decorator>\n</box>',
  },
  meter: {
    kind: 'primitive', group: 'Feedback', interactive: true,
    doc: 'The Cloud dashboard usage meter: a dotted bar of value out of max that turns amber at warnAt and red at alarmAt (fractions of max), with "72% | 36K/50K" beside it. For quotas, allowances and load. labels: both, percent, value or none; compact: a thin bar.',
    props: {
      value: { type: 'number' }, max: { type: 'number', doc: 'default 1, so a 0–1 ratio works alone' },
      unit: UNIT_WORD, label: { type: 'string' },
      warnAt: { type: 'number', doc: 'default 0.8' }, alarmAt: { type: 'number', doc: 'default 1' },
      labels: { enum: ['both', 'percent', 'value', 'none'] }, compact: { type: 'boolean' },
    },
    example: '<box gap={4}>\n  <meter label="Agent session minutes this billing period" value={36200} max={50000}/>\n  <meter label="Concurrent connections" value={149} max={150} warnAt={0.95} alarmAt={0.99}/>\n  <meter label="Worker load" value={0.86} labels="percent" compact/>\n</box>',
  },
  outcomeBar: {
    kind: 'primitive', group: 'Feedback', interactive: true,
    doc: 'A pass, fail and pending split as one dotted bar (green, red, grey), like the Cloud dashboard test runs, with the counts beside it.',
    props: { passed: { type: 'number' }, failed: { type: 'number' }, pending: { type: 'number' }, label: { type: 'string' } },
    example: '<outcomeBar label="Scenario runs" passed={42} failed={3} pending={5}/>',
  },
  emptyState: {
    kind: 'primitive', group: 'Feedback',
    doc: 'What shows when there is nothing to show. Without a title: the Cloud dashboard\'s small "No data for the selected time range." pill (description replaces the words). With a title: an icon, the title and a description, and children (buttons) as next steps.',
    props: { title: { type: 'string' }, description: { type: 'string' }, icon: ICON },
    example: '<emptyState icon="hashtag" title="No phone numbers yet" description="Rent a number so your voice agents can answer inbound calls.">\n  <button variant="primary" icon="plus">Rent a number</button>\n</emptyState>\n<emptyState/>',
  },
  progress: {
    kind: 'primitive', group: 'Feedback', interactive: true,
    doc: 'Horizontal bar, value out of max.',
    props: { value: { type: 'number' }, max: { type: 'number' }, variant: { enum: ['accent', 'success', 'warning', 'error'] }, size: { enum: ['md', 'sm', 'lg'] } },
    example: '<progress value={72} max={100} variant="warning"/>',
  },
  alert: {
    kind: 'primitive', group: 'Feedback',
    doc: 'Callout with an icon. tip: helpful aside; note: notice this; important: needed to succeed; caution: risky; warning: harmful; security; promotion.',
    props: { variant: { enum: ['note', 'tip', 'important', 'caution', 'warning', 'security', 'promotion'] }, size: { enum: ['md', 'sm'] }, title: { type: 'string' } },
    example: '<alert variant="caution" title="Close to your limit">20 agents will need about 24,000 minutes a month.</alert>',
  },
  skeleton: {
    kind: 'primitive', group: 'Feedback', interactive: true,
    doc: 'Grey placeholder lines for content that is not known yet.',
    props: { lines: { type: 'number', doc: '1–6' } },
    example: '<skeleton lines={3}/>',
  },

  // ---------------------------------------------------------------- inputs
  button: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'Bytes Button. Children are its label. One primary button per view.',
    props: {
      variant: { enum: ['secondary', 'primary', 'ghost', 'destructive'] },
      size: { enum: ['md', 'sm', 'lg'] },
      icon: { ...ICON, doc: 'icon before the label' },
      iconRight: { ...ICON, doc: 'icon after the label' },
      disabled: { type: 'boolean' },
      onClick: { fn: true },
    },
    example: '<box direction="row" gap={2} wrap>\n  <button variant="primary">Deploy</button>\n  <button>Preview</button>\n  <button variant="ghost" icon="copy">Copy</button>\n  <button variant="destructive">Delete</button>\n</box>',
  },
  toggle: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'A button that stays pressed. onChange gets true/false.',
    props: { pressed: { type: 'boolean' }, label: { type: 'string' }, icon: ICON, variant: { enum: ['outline', 'ghost'] }, size: { enum: ['sm', 'lg'] }, onChange: { fn: true } },
    example: '{@body const [muted, setMuted] = DIL.useState(false)}\n<toggle pressed={muted} icon="mic" label="Mute" onChange={setMuted}/>',
  },
  toggleGroup: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'A row of toggles. One choice by default (value is a string); with multiple, value is an array. onChange gets the new value.',
    props: { options: OPTIONS, value: { type: 'any' }, multiple: { type: 'boolean' }, variant: { enum: ['outline', 'ghost'] }, size: { enum: ['sm', 'lg'] }, onChange: { fn: true } },
    example: '{@body const [voice, setVoice] = DIL.useState("warm")}\n<toggleGroup value={voice} options={[{ value: "warm", label: "Warm" }, { value: "crisp", label: "Crisp" }, { value: "calm", label: "Calm" }]} onChange={setVoice}/>',
  },
  tabs: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'Switch between views; show the matching content with {#if}. segmented looks like a control, underline like page tabs, default is plain text.',
    props: { options: OPTIONS, value: { type: 'string' }, variant: { enum: ['segmented', 'underline', 'default'] }, onChange: { fn: true } },
    example: '{@body const [range, setRange] = DIL.useState("24h")}\n<tabs variant="underline" value={range} options={[{ value: "24h", label: "24 hours" }, { value: "7d", label: "7 days" }]} onChange={setRange}/>',
  },
  checkbox: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'Checkbox with a label. onChange gets true/false.',
    props: { checked: { type: 'boolean' }, label: { type: 'string' }, description: { type: 'string' }, disabled: { type: 'boolean' }, onChange: { fn: true } },
    example: '{@body const [rec, setRec] = DIL.useState(true)}\n<checkbox checked={rec} label="Record calls" description="Stored for 30 days" onChange={setRec}/>',
  },
  radioGroup: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'Pick one of a few options, all visible. onChange gets the value.',
    props: { options: OPTIONS, value: { type: 'string' }, onChange: { fn: true } },
    example: '{@body const [region, setRegion] = DIL.useState("us")}\n<radioGroup value={region} options={[{ value: "us", label: "US East" }, { value: "eu", label: "EU West" }]} onChange={setRegion}/>',
  },
  switch: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'On/off switch. onChange gets true/false.',
    props: { checked: { type: 'boolean' }, label: { type: 'string' }, onChange: { fn: true } },
    example: '{@body const [noise, setNoise] = DIL.useState(true)}\n<switch checked={noise} label="Noise cancellation" onChange={setNoise}/>',
  },
  slider: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'Range slider. onChange gets the number.',
    props: { min: { type: 'number' }, max: { type: 'number' }, step: { type: 'number' }, value: { type: 'number' }, onChange: { fn: true } },
    example: '{@body const [agents, setAgents] = DIL.useState(20)}\n<slider min={1} max={100} value={agents} onChange={setAgents}/>',
  },
  select: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'Dropdown, for longer lists. onChange gets the value.',
    props: { value: { type: 'string' }, options: OPTIONS, placeholder: { type: 'string' }, onChange: { fn: true } },
    example: '{@body const [llm, setLlm] = DIL.useState("")}\n<select value={llm} placeholder="Choose an LLM" options={[{ value: "a", label: "Model A" }, { value: "b", label: "Model B" }]} onChange={setLlm}/>',
  },
  input: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'Single-line text field. onChange gets the text (a string, even for type="number").',
    props: { value: { type: 'string' }, placeholder: { type: 'string' }, label: { type: 'string' }, type: { enum: ['text', 'number', 'email', 'search'] }, size: { enum: ['md', 'sm', 'lg'] }, onChange: { fn: true } },
    example: '{@body const [name, setName] = DIL.useState("")}\n<input label="Agent name" value={name} placeholder="support-agent" onChange={setName}/>',
  },
  textarea: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'Multi-line text field. onChange gets the text.',
    props: { value: { type: 'string' }, placeholder: { type: 'string' }, label: { type: 'string' }, rows: { type: 'number' }, onChange: { fn: true } },
    example: '{@body const [prompt, setPrompt] = DIL.useState("")}\n<textarea label="Instructions" rows={3} value={prompt} placeholder="You are a friendly support agent…" onChange={setPrompt}/>',
  },
  calendar: {
    kind: 'primitive', group: 'Inputs', interactive: true,
    doc: 'Month calendar. Dates are "YYYY-MM-DD" strings. single: value is one date; range: value is { from, to }. onChange gets the new value.',
    props: { mode: { enum: ['single', 'range'] }, value: { type: 'any' }, onChange: { fn: true } },
    example: '{@body const [day, setDay] = DIL.useState("2026-10-20")}\n<calendar value={day} onChange={setDay}/>',
  },

  // ---------------------------------------------------------------- server-defined
  AsyncImage: { kind: 'server', interactive: true, doc: 'Image found by the server from a search query. Never a URL.', props: { query: { type: 'string' }, aspectRatio: { type: 'string' }, maxWidth: { type: 'string' } } },

  // ---------------------------------------------------------------- composites (pre-written in DIL)
  PlanCard: {
    kind: 'composite',
    doc: 'A plan to choose: name, price, features, call to action.',
    props: {
      name: { type: 'string' },
      price: { type: 'any' },
      period: { type: 'string' },
      description: { type: 'string' },
      badge: { type: 'string' },
      features: { type: 'array' },
      cta: { type: 'string' },
      highlighted: { type: 'boolean' },
      onSelect: { fn: true },
    },
  },
};

// The value a prop falls back to when the model leaves it out or gets it wrong.
export function defaultOf(spec) {
  if ('default' in spec) return spec.default;
  return spec.enum ? spec.enum[0] : undefined;
}

// Is v allowed for this prop? Used by the compiler for literals and the renderer for everything.
export function allowed(spec, v) {
  if (spec.fn) return !!(v && typeof v === 'object' && 'fn' in v);
  if (spec.enum) return spec.enum.includes(v);
  if (spec.space) return Number.isInteger(v) && v >= 0 && v <= 8;
  if (spec.type === 'any') return true;
  if (spec.type === 'array') return Array.isArray(v);
  if (spec.type) return typeof v === spec.type;
  return true;
}

/*
 * The renderer's gate: only props the catalog knows, only allowed values.
 * Anything else becomes the default (or is dropped), so a bad value from a
 * model expression can never reach a component as arbitrary styling.
 */
export function sanitize(type, props) {
  const entry = CATALOG[type];
  const out = {};
  if (!entry) return out;
  for (const [name, spec] of Object.entries(entry.props)) {
    let v = props?.[name];
    // forgive the common slips: "5" for a number, 5 for a string
    if (spec.type === 'number' && typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) v = Number(v);
    if (spec.type === 'string' && typeof v === 'number') v = String(v);
    out[name] = v !== undefined && v !== null && allowed(spec, v) ? v : defaultOf(spec);
  }
  return out;
}

/*
 * How each primitive explains itself to the decision model (Jev). Jev reads
 * literally, so `describe` says what the part is and when to pick it, and
 * `discriminate` names its nearest look-alike. Kept free of any one scenario's
 * words: the constructor's questions are generated from these.
 */
const DECISION = {
  box: { describe: 'A plain container that groups other parts in a row or a column, optionally with a border or tinted background.', discriminate: 'Not a card: a box has no title of its own.' },
  grid: { describe: 'A set of equal-width columns, for laying several parts side by side in a tidy grid.', discriminate: 'Not a table: a grid arranges parts, it does not show rows of data.' },
  tiles: { describe: 'A dashboard grid that lays out framed figure tiles and chart tiles in rows, each tile taking a quarter, a third, half or all of the row.', discriminate: 'Not a plain grid: its children are dashboard tiles of different widths.' },
  tile: { describe: 'A framed dashboard panel with a small caps heading and an info note, holding one chart, figure, list or table.', discriminate: 'Not a card: it is a fixed-height dashboard panel for one figure or chart.' },
  separator: { describe: 'A thin horizontal line that divides one section from the next.', discriminate: 'Not a heading: it has no words.' },
  card: { describe: 'A framed panel with a title and an optional description, holding related parts.', discriminate: 'Not a plain box: a card always has a title.' },
  accordion: { describe: 'A stack of sections that each open and close when clicked, like an FAQ.', discriminate: 'Not tabs: several sections are stacked vertically and expand in place.' },
  accordionItem: { describe: 'One section inside an accordion: a clickable heading with hidden content.', discriminate: 'Only used inside an accordion.' },
  title: { describe: 'A heading: short bold words that name a section.', discriminate: 'Not a paragraph: a title is short and large.' },
  text: { describe: 'A paragraph of ordinary words, for notes, explanations or captions.', discriminate: 'Not a title: a paragraph is normal-sized body text.' },
  bold: { describe: 'Emphasised words inside a sentence.', discriminate: 'Not a heading: it sits inside a sentence.' },
  code: { describe: 'A short piece of code or an identifier inside a sentence, in a monospaced font.', discriminate: 'Not a code block: it sits inside a sentence.' },
  codeblock: { describe: 'A multi-line block of code, commands or configuration in a monospaced font.', discriminate: 'Not inline code: it stands on its own lines.' },
  link: { describe: 'Clickable words that open a web address in a new tab.', discriminate: 'Not a button: it looks like underlined text.' },
  kbd: { describe: 'A keyboard key shown as a small key cap, such as Esc or Enter.', discriminate: 'Not a badge: it represents a key to press.' },
  icon: { describe: 'A small symbol, such as a check mark, clock, phone or warning sign.', discriminate: 'Not an avatar: an icon is a symbol, not a person.' },
  avatar: { describe: "A person's initial on a small coloured square, to stand for who someone is.", discriminate: 'Not an icon: it represents a person.' },
  table: { describe: 'Rows and columns of data, like a spreadsheet, for listing records with several fields each.', discriminate: 'Not a list of items: a table compares the same fields across many rows.' },
  item: { describe: 'One row in a list: an icon, a title, a short description, and optional buttons on the right.', discriminate: 'Not a table row: items are roomy rows with actions.' },
  stat: { describe: 'One big number with its unit, for a single key figure such as a total or an average.', discriminate: 'Not a chart: one number, no history.' },
  StatTile: { describe: 'A framed headline figure with a small label, and an arrow showing how much it went up or down against an earlier period.', discriminate: 'Not a plain big number: it is framed and can show the change.' },
  fields: { describe: 'A row of labelled values, like the details at the top of a record page: an ID, a status, a phone number, a duration, each under its label.', discriminate: 'Not a table: one record, its fields side by side.' },
  eventList: { describe: 'A list of recurring problems or log events, each row with a severity, a message, when it was first and last seen, a count and small trend bars.', discriminate: 'Not a table: each row is one problem with its own trend.' },
  deploymentCard: { describe: 'A card for one deployed voice bot: its name and ID, its kind, a couple of live figures, its status and when it was last released.', discriminate: 'Not a stat tile: it describes one deployed bot, not one figure.' },
  lineChart: { describe: 'A line chart of values over time, with one line per series.', discriminate: 'Not a bar chart: the horizontal axis is time and values are joined by lines.' },
  histogram: { describe: 'Bars over time: a volume or count for each hour or day, optionally stacked by group.', discriminate: 'Not a line chart: each time bucket is a bar.' },
  barChart: { describe: 'Bars by category: one bar (or group of bars) per named category, for comparing amounts.', discriminate: 'Not a histogram: the horizontal axis is categories, not time.' },
  percentileChart: { describe: 'Box plots showing the spread of many measurements per group: the middle value, the typical range, slow outliers.', discriminate: 'Not a bar chart: it shows a spread of values, not one amount.' },
  distribution: { describe: 'How a whole splits into named parts: a donut of shares, a ranked list, horizontal bars, or one segmented bar.', discriminate: 'Not a bar chart: it shows the parts of one total.' },
  badge: { describe: 'A small capsule label with a word or two, such as a tag or state.', discriminate: 'Not a button: it cannot be clicked.' },
  status: { describe: 'A coloured dot with a short label showing whether something is healthy, warning, failing or pending.', discriminate: 'Not a badge: it is a status light.' },
  decorator: { describe: 'A short category label with a thin coloured bar before it, marking what kind of thing a value is.', discriminate: 'Not a badge: it is plain text with a coloured marker.' },
  meter: { describe: 'A usage bar showing how much of a limit or allowance is used, turning amber then red as it fills, with the percent and amount beside it.', discriminate: 'Not a progress bar for a task: it measures use against a limit.' },
  outcomeBar: { describe: 'One bar split into passed, failed and pending parts in green, red and grey, with the counts beside it.', discriminate: 'Not a usage bar: it splits results into outcomes.' },
  emptyState: { describe: 'A placeholder saying there is nothing to show yet, with an icon, a short explanation and maybe a button to get started.', discriminate: 'Not an alert: it stands in for missing content.' },
  progress: { describe: 'A horizontal bar that fills up to show how far along something is, out of a maximum.', discriminate: 'Not a slider: it cannot be dragged.' },
  alert: { describe: 'A highlighted callout box with an icon, for a warning, a tip or something important to notice.', discriminate: 'Not a paragraph: it stands out in colour.' },
  skeleton: { describe: 'Grey placeholder bars that stand in for content that is still loading.', discriminate: 'Not a progress bar: it shows nothing measurable.' },
  button: { describe: 'A clickable button with a short label that does something when pressed.', discriminate: 'Not a link: it looks like a button.' },
  toggle: { describe: 'A single button that stays pressed in or out, for turning one option on or off.', discriminate: 'Not a switch: it looks like a button.' },
  toggleGroup: { describe: 'A row of joined buttons where one (or several) can be selected at a time.', discriminate: 'Not tabs: it picks a setting rather than switching views.' },
  tabs: { describe: 'A row of tabs for switching between views or time ranges.', discriminate: 'Not a toggle group: tabs switch what is shown.' },
  checkbox: { describe: 'A small square box with a label that can be ticked or unticked, alone or as one of several tick boxes.', discriminate: 'Not a switch: it is a tick box.' },
  radioGroup: { describe: 'A short list of options, all visible, where exactly one can be chosen.', discriminate: 'Not a dropdown: every option is shown at once.' },
  switch: { describe: 'An on/off switch with a label, like a light switch.', discriminate: 'Not a checkbox: it slides between on and off.' },
  slider: { describe: 'A draggable control for choosing a number within a range.', discriminate: 'Not a progress bar: the user drags it.' },
  select: { describe: 'A dropdown menu for choosing one option from a longer list.', discriminate: 'Not a radio group: options are hidden until opened.' },
  input: { describe: 'A single-line box the user types into, such as a name, email or search.', discriminate: 'Not a text area: one line only.' },
  textarea: { describe: 'A tall box for typing several lines of text.', discriminate: 'Not a single-line field.' },
  calendar: { describe: 'A month calendar for picking a date or a range of dates.', discriminate: 'Not a chart: it is for choosing dates.' },
};
for (const [tag, d] of Object.entries(DECISION)) if (CATALOG[tag]) CATALOG[tag].decision = d;
