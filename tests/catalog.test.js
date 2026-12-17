/*
 * Gap checks: the catalog is the one contract, and these tests fail when
 * anything around it drifts.
 *   catalog ↔ renderer   every component is drawn, nothing is drawn that isn't in the catalog
 *   catalog → Bytes      every allowed variant, size and icon exists in the vendored Bytes source
 *   catalog → model      every example compiles cleanly, and so does the generated gallery
 * Run `pnpm sync:bytes` and then `pnpm test` to see whether a Bytes update broke anything.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { CATALOG, ICONS, allowed, defaultOf } from '../src/catalog/catalog.js';
import { CHART_COLORS, CHART_UNITS, DECORATOR_COLOR, TILE_HEIGHT, TILE_WIDTH } from '../src/renderer/tokens.js';
import { gallerySource, MORE_EXAMPLES } from '../src/catalog/gallery.js';
import { compileDIL } from '../src/dil/compile.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const bytes = (name) => read(`vendor/bytes-react/src/components/${name}.tsx`);
const primitives = Object.entries(CATALOG).filter(([, e]) => e.kind === 'primitive').map(([t]) => t);

// Keys of one object in a source file, found by the text that opens it,
// e.g. 'size: {' inside a cva call, or 'export const sizes = {'.
function keysIn(src, opener) {
  if (!opener.includes('{')) opener = `${opener}: {`;
  const at = src.indexOf(opener);
  assert.ok(at >= 0, `no "${opener}" block found`);
  let depth = 0, i = src.indexOf('{', at), body = '';
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) break;
    else if (depth === 1) body += src[i];
  }
  // keys at the block's own level: lines like `  sm: '…',` or `  'icon-sm': '…',` or `  primary:` (value on the next line)
  return [...body.matchAll(/^\s*'?([\w-]+)'?:(?:\s|$)/gm)].map((m) => m[1]); // not Tailwind's `dark:…` inside class strings
}
const stringsIn = (src, name) => {
  const m = new RegExp(`${name}[^=]*=\\s*\\[([^\\]]*)\\]`).exec(src);
  assert.ok(m, `no ${name} array found`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
};
const subset = (ours, theirs, what) => {
  const missing = ours.filter((v) => !theirs.includes(String(v)));
  assert.deepEqual(missing, [], `${what}: catalog allows ${missing.join(', ')} but Bytes has only ${theirs.join(', ')}`);
};

test('every catalog component has a renderer, and the renderer draws nothing else', () => {
  const src = read('src/renderer/components.jsx');
  const body = src.slice(src.indexOf('const RENDER = {'), src.indexOf('export const RENDERED_TYPES'));
  const rendered = [...body.matchAll(/^  (\w+): \(/gm)].map((m) => m[1]);
  assert.deepEqual(primitives.filter((t) => !rendered.includes(t)), [], 'in the catalog but never drawn');
  // `image` is what the server-defined AsyncImage becomes
  assert.deepEqual(rendered.filter((t) => !primitives.includes(t) && t !== 'image'), [], 'drawn but not in the catalog');
});

test('every allowed variant and size exists in Bytes', () => {
  const p = (tag, prop) => CATALOG[tag].props[prop].enum;
  const button = bytes('Button');
  subset(p('button', 'variant'), keysIn(button, 'variant'), 'Button variant');
  subset(p('button', 'size'), keysIn(button, 'size'), 'Button size');
  const badge = bytes('Badge');
  subset(p('badge', 'variant'), keysIn(badge, 'export const variants = {'), 'Badge variant');
  subset(p('badge', 'size'), keysIn(badge, 'export const sizes = {'), 'Badge size');
  subset(p('toggle', 'variant'), stringsIn(bytes('Toggle'), 'TOGGLE_VARIANTS'), 'Toggle variant');
  subset(p('toggle', 'size'), stringsIn(bytes('Toggle'), 'TOGGLE_SIZES'), 'Toggle size');
  subset(p('toggleGroup', 'variant'), stringsIn(bytes('Toggle'), 'TOGGLE_VARIANTS'), 'ToggleGroup variant');
  subset(p('item', 'variant'), stringsIn(bytes('Item'), 'ITEM_VARIANTS'), 'Item variant');
  subset(p('item', 'size'), stringsIn(bytes('Item'), 'ITEM_SIZES'), 'Item size');
  subset(p('progress', 'variant'), stringsIn(bytes('Progress'), 'PROGRESS_VARIANTS'), 'Progress variant');
  subset(p('progress', 'size'), keysIn(bytes('Progress'), 'size'), 'Progress size');
  subset(p('kbd', 'size'), stringsIn(bytes('Kbd'), 'KBD_SIZES'), 'Kbd size');
  subset(p('alert', 'variant'), keysIn(bytes('Alert'), 'variant'), 'Alert variant');
  subset(p('alert', 'size'), keysIn(bytes('Alert'), 'size'), 'Alert size');
  subset(p('tabs', 'variant'), keysIn(bytes('Tabs'), 'variant'), 'Tabs variant');
  subset(p('link', 'variant'), keysIn(bytes('Link'), 'variant'), 'Link variant');
  subset(p('avatar', 'color'), stringsIn(bytes('Avatar'), 'AVATAR_COLOR_SCHEME_NAMES'), 'Avatar color');
  const status = /export type Status =([^;]+);/.exec(bytes('StatusIndicator'))[1];
  subset(p('status', 'status'), [...status.matchAll(/'([^']+)'/g)].map((m) => m[1]), 'StatusIndicator status');
});

test('every icon name points at a real Bytes icon', () => {
  const sources = read('vendor/bytes-react/src/icons/central-line.tsx') + read('vendor/bytes-react/gen/icons/index.ts') + read('vendor/bytes-react/gen/icons/custom/index.ts');
  const missing = Object.values(ICONS).filter((n) => !new RegExp(`\\b${n}\\b`).test(sources) && n !== 'RobotIcon');
  assert.deepEqual(missing, []);
});

test('every default is an allowed value', () => {
  for (const [tag, e] of Object.entries(CATALOG)) {
    for (const [name, spec] of Object.entries(e.props)) {
      const d = defaultOf(spec);
      if (d !== undefined) assert.ok(allowed(spec, d), `<${tag} ${name}> default ${JSON.stringify(d)} is not allowed`);
    }
  }
});

test('every component has an example the model can learn from, and it compiles cleanly', () => {
  const noExample = ['accordionItem', 'bold', 'code']; // shown inside other examples or as Markdown
  for (const tag of primitives) {
    const ex = CATALOG[tag].example;
    if (noExample.includes(tag)) continue;
    assert.ok(ex, `<${tag}> has no example`);
    const c = compileDIL(ex);
    assert.deepEqual([...c.diagnostics, ...c.recovery], [], `<${tag}> example`);
    assert.ok(ex.includes(`<${tag}`), `<${tag}> example doesn't use <${tag}>`);
  }
});

test('the gallery (every component, every variant) compiles with no notes', () => {
  const c = compileDIL(gallerySource());
  assert.deepEqual([...c.diagnostics, ...c.recovery], []);
});

test('every chart unit is a real Cloud dashboard unit, and the charts are vendored', () => {
  const proto = read('vendor/cloud/gen/proto/cloud_analytics_pb.ts');
  const units = /export enum AnalyticsUnit_Type \{([\s\S]*?)\n\}/.exec(proto)[1];
  const theirs = [...units.matchAll(/^\s+(\w+) = \d+,/gm)].map((m) => m[1]);
  subset(Object.values(CHART_UNITS), theirs, 'Chart unit');
  for (const f of ['LineChart', 'LineChartTrendGraph', 'BarChart', 'Histogram', 'percentile-column-chart/PercentileColumnChart']) {
    assert.ok(read(`vendor/cloud/components/analytics-v2/charts/${f}.tsx`).length > 0, `${f} missing: run pnpm sync:cloud-charts`);
  }
});

test('every primitive explains itself to the decision model (describe + discriminate)', () => {
  for (const [tag, e] of Object.entries(CATALOG)) {
    if (e.kind !== 'primitive') continue;
    assert.ok(e.decision?.describe?.length > 10, `<${tag}> has no decision.describe`);
    assert.ok(e.decision?.discriminate?.length > 5, `<${tag}> has no decision.discriminate`);
  }
});

// ---- the Cloud dashboard parts (vendor/cloud): tiles, stat tiles, meters, cells, labels

test('every extra gallery program compiles cleanly and uses its component', () => {
  for (const [tag, list] of Object.entries(MORE_EXAMPLES)) {
    assert.ok(CATALOG[tag], `MORE_EXAMPLES has <${tag}>, which the catalog doesn't`);
    for (const src of list) {
      const c = compileDIL(src);
      assert.deepEqual([...c.diagnostics, ...c.recovery], [], `<${tag}> extra program`);
      assert.ok(src.includes(`<${tag}`), `<${tag}> extra program doesn't use <${tag}>`);
    }
  }
});

test('tile widths and heights are the Cloud tile sizes, and every width spans 12 columns when stacked', () => {
  assert.deepEqual(CATALOG.tile.props.width.enum, Object.keys(TILE_WIDTH));
  assert.deepEqual(CATALOG.StatTile.props.width.enum, Object.keys(TILE_WIDTH));
  assert.deepEqual([...CATALOG.tile.props.height.enum].sort(), Object.keys(TILE_HEIGHT).sort());
  const proto = read('vendor/cloud/gen/proto/cloud_analytics_pb.ts');
  const heights = /export enum AnalyticsLayout_Tile_Height \{([\s\S]*?)\n\}/.exec(proto)[1];
  subset(Object.values(TILE_HEIGHT), [...heights.matchAll(/^\s+(\w+) = \d+,/gm)].map((m) => m[1]), 'Tile height');
  for (const [w, cls] of Object.entries(TILE_WIDTH)) assert.match(cls, /^col-span-(12|6)\b/, `${w} stacks on narrow screens`);
});

test('every categorical and series colour is a Bytes colour token', () => {
  const tokens = read('vendor/bytes-core/gen/tailwind/tailwind-colors.css');
  for (const [name, cls] of Object.entries(DECORATOR_COLOR)) {
    const token = cls.replace(/^bg-/, '');
    assert.ok(new RegExp(`--lk-color-${token}:`).test(tokens), `decorator ${name}: no Bytes colour ${token}`);
  }
  assert.deepEqual(CATALOG.decorator.props.color.enum, Object.keys(DECORATOR_COLOR));
  const chartColors = read('vendor/bytes-core/colors/two-face-colors.ts');
  for (const c of CHART_COLORS) assert.ok(new RegExp(`\\b${c}\\b`).test(chartColors), `chart colour ${c}`);
});

test('the Cloud parts the renderer draws are vendored, and the Bytes shim exports what they import', () => {
  const ours = read('src/renderer/dashboard.jsx') + read('src/renderer/cloud-charts.jsx');
  const vendored = [...ours.matchAll(/from '@\/([^']+)'/g)].map((m) => m[1]);
  assert.ok(vendored.length > 10);
  const exists = (p) => ['.tsx', '.ts'].some((ext) => { try { return read(`vendor/cloud/${p}${ext}`).length > 0; } catch { return false; } });
  for (const p of vendored) assert.ok(exists(p), `${p} is not in vendor/cloud: add it to scripts/sync-cloud-charts.py and run pnpm sync:cloud-charts`);
  // every name a vendored file imports from '@repo/bytes-react' (icons come from the icon index)
  const shim = read('src/renderer/bytes-shim.js');
  const files = execSync('git ls-files -co --exclude-standard vendor/cloud', { cwd: new URL('..', import.meta.url) }).toString().trim().split('\n').filter((f) => /\.tsx?$/.test(f));
  const missing = new Set();
  for (const f of files) {
    for (const m of read(f).matchAll(/import\s*\{([^}]*)\}\s*from\s*'@repo\/bytes-react'/g)) {
      for (const n of m[1].split(',').map((x) => x.trim()).filter((x) => x && !x.startsWith('type '))) {
        const name = n.split(' as ')[0];
        if (!name.endsWith('Icon') && !new RegExp(`\\b${name}\\b`).test(shim)) missing.add(`${name} (${f})`);
      }
    }
  }
  assert.deepEqual([...missing], [], 'export these from src/renderer/bytes-shim.js');
});

test('StatTile is a primitive drawn with the Cloud StatTile, not a composite any more', () => {
  assert.equal(CATALOG.StatTile.kind, 'primitive');
  assert.doesNotMatch(/COMPOSITE_SOURCES = \{([^}]*)\}/.exec(read('src/catalog/composites/index.js'))[1], /StatTile/);
  assert.match(read('src/renderer/dashboard.jsx'), /from '@\/components\/analytics-v2\/StatTile'/);
  // the patterns still write <StatTile label value>, and old prompts a string delta and a tone
  const c = compileDIL('<StatTile label="Sessions" value={1204}/>\n<StatTile label="Latency" value={412} unit="ms" delta="+3%" deltaTone="moderate"/>');
  assert.deepEqual([...c.diagnostics, ...c.recovery], []);
});

test('the status prop lists, table formats and decorator kinds the docs name are the ones the renderer reads', () => {
  for (const d of CATALOG.status.props.domain.enum) assert.ok(CATALOG.table.doc.includes(d), `table doc misses status domain ${d}`);
  assert.deepEqual(CATALOG.decorator.props.kind.enum, ['participant', 'egress', 'model', 'level']);
});
