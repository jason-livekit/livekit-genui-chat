import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileDIL } from '../src/dil/compile.js';
import { createRuntime } from '../src/dil/runtime.js';
import { groupOps, opLineText } from '../src/dil/format.js';

const ARTICLE = [
  '## Team plan estimate',
  'Drag the slider to see the **monthly price** for your team.',
  '{@body const [seats,setSeats] = DIL.useState(8)}',
  '{@body const price = seats*29}',
  '<box border padding={3} gap={2}>',
  '  <slider min={1} max={50} value={seats} onChange={setSeats}/>',
  '  <title size="xl">${price}/mo</title>',
  '</box>',
].join('\n');

const lines = (ops) => groupOps(ops).map(opLineText);
const composite = (name) => compileDIL(readFileSync(new URL(`../src/catalog/composites/${name}.dil`, import.meta.url), 'utf8'), { composite: name });

test('article example: first render matches the article op table', () => {
  const c = compileDIL(ARTICLE);
  assert.deepEqual(c.recovery, []);
  assert.deepEqual(c.diagnostics, []);
  assert.deepEqual(c.constants, { 0: 'Team plan estimate', 1: 'Drag the slider to see the ', 2: 'monthly price', 3: ' for your team.', 4: '$', 5: '/mo' });
  const rt = createRuntime();
  const out = lines(rt.load(c).ops);
  assert.equal(out.length, 13);
  assert.equal(out[8], 'CREATE #9 slider  SET min = 1, max = 50, value = 8, onChange = fn#1  PLACE under #8 at 0');
  assert.equal(out[11], 'CREATE #12 text "232"  PLACE under #10 at 1');
  assert.deepEqual(lines(rt.invoke(1, [9]).ops), ['SET #9 value = 9', 'SET #12 text = "261"']);
});

test('partial stream: open box without content is dropped, with content auto-closed', () => {
  const empty = compileDIL(ARTICLE.slice(0, ARTICLE.indexOf('<slider')));
  assert.ok(empty.recovery.some((d) => d.code === 'unclosed_block' && d.dropped));
  const mid = compileDIL(ARTICLE.slice(0, ARTICLE.indexOf('${pri') + 5));
  assert.deepEqual(mid.recovery.map((d) => [d.code, d.dropped]), [['unterminated_braced_value', true], ['unclosed_block', false], ['unclosed_block', false]]);
});

test('{#if} / {:else} and {#each} render and react to state', () => {
  const src = [
    '{@body const [on,setOn] = DIL.useState(false)}',
    '{@body const items = ["a", "b"]}',
    '{#if on}<badge>On</badge>{:else}<badge>Off</badge>{/if}',
    '<box>{#each items as it, i}<text>{i}:{it}</text>{/each}</box>',
    '<switch checked={on} onChange={setOn}/>',
  ].join('\n');
  const c = compileDIL(src);
  assert.deepEqual(c.recovery, []);
  const rt = createRuntime();
  const first = lines(rt.load(c).ops).join('\n');
  assert.match(first, /text "Off"/);
  assert.match(first, /text "0"[\s\S]*text "a"[\s\S]*text "1"[\s\S]*text "b"/);
  assert.match(lines(rt.invoke(1, [true]).ops).join('\n'), /SET #2 text = "On"/);
});

test('partial {#if}: dropped while empty, auto-closed once it has content', () => {
  assert.ok(compileDIL('{#if x}').recovery.some((d) => d.code === 'unclosed_block' && d.dropped));
  assert.ok(compileDIL('{#if x}<badge>Hi</badge>').recovery.some((d) => d.code === 'unclosed_block' && !d.dropped));
  assert.ok(compileDIL('{#if x').recovery.some((d) => d.code === 'unterminated_braced_value'));
});

test('composites compile cleanly and render through the runtime', () => {
  const tile = composite('StatTile');
  const plan = composite('PlanCard');
  for (const c of [tile, plan]) { assert.deepEqual(c.recovery, []); assert.deepEqual(c.diagnostics, []); }
  const rt = createRuntime();
  assert.equal(rt.defineComposites({ StatTile: tile.code, PlanCard: plan.code }).error, null);
  const prog = compileDIL([
    '{@body const [pick,setPick] = DIL.useState("")}',
    '<StatTile label="Sessions" value="1,204" delta="+12%"/>',
    '<PlanCard name="Team" price="$50" features={["5 seats", "SSO"]} cta="Choose" onSelect={() => setPick("Team")}/>',
    '<text>{pick}</text>',
  ].join('\n'));
  assert.deepEqual(prog.diagnostics, []);
  const out = lines(rt.load(prog).ops).join('\n');
  assert.match(out, /text "Sessions"/);
  assert.match(out, /text "\+12%"/);
  assert.match(out, /text "5 seats"[\s\S]*text "SSO"/);
  const button = /CREATE #(\d+) button.*onClick = fn#(\d+)/.exec(out);
  assert.ok(button, 'plan card has a button with a handler');
  assert.match(lines(rt.invoke(Number(button[2]), []).ops).join('\n'), /text = "Team"/);
});

test('catalog validation strips bad props and unknown components', () => {
  const c = compileDIL('<box shadow="lg" gap={2}><title size="huge">x</title><chart/></box>');
  assert.deepEqual(c.diagnostics.map((d) => d.code).sort(), ['invalid_literal', 'unknown_component', 'unknown_prop']);
});

test('every example compiles cleanly (except the deliberate violations)', async () => {
  const { EXAMPLES } = await import('../src/examples.js');
  const rt = createRuntime();
  rt.defineComposites({ PlanCard: composite('PlanCard').code }); // StatTile is a primitive now (the Cloud's own)
  for (const ex of EXAMPLES) {
    const c = compileDIL(ex.src);
    assert.deepEqual(c.recovery, [], ex.name);
    if (ex.name !== 'Catalog violations') assert.deepEqual(c.diagnostics, [], ex.name);
    assert.doesNotThrow(() => new Function('DIL', '__dil', 'GenUI', c.code), ex.name);
    const r = createRuntime();
    r.defineComposites({ PlanCard: composite('PlanCard').code });
    const res = r.load(c);
    assert.equal(res.error, null, ex.name);
    assert.ok(res.ops.length > 0, ex.name);
  }
});

// ---- stable ids (intent → UI constructor): an id attribute becomes the element's key
test('an id attribute is accepted on any element without diagnostics', () => {
  const c = compileDIL('<box id="b1"><text id="a">A</text><StatTile id="s1" label="x" value="1"/></box>');
  assert.deepEqual(c.diagnostics, []);
});

test('keyed reconcile: inserting before keyed siblings keeps them', () => {
  const rt = createRuntime();
  const load = (src) => { const c = compileDIL(src); return rt.load({ code: c.code, constants: c.constants, appData: c.appData }).ops; };
  const first = load('<box id="root"><text id="a">A</text><text id="b">B</text></box>');
  const idOf = (ops, text) => ops.find((o) => o.op === 'CREATE' && o.text === text);
  const ids = first.filter((o) => o.op === 'CREATE').map((o) => o.id);
  const ops = load('<box id="root"><text id="z">Z</text><text id="a">A</text><text id="b">B</text></box>');
  assert.equal(ops.filter((o) => o.op === 'REMOVE').length, 0, 'nothing removed');
  const created = ops.filter((o) => o.op === 'CREATE');
  assert.equal(created.length, 2, 'only the new text element and its text run');
  assert.ok(created.every((o) => !ids.includes(o.id)));
  assert.ok(idOf(ops, 'Z'));
});

test('keyed reconcile: a moved keyed node is placed, not recreated', () => {
  const rt = createRuntime();
  const load = (src) => { const c = compileDIL(src); return rt.load({ code: c.code, constants: c.constants, appData: c.appData }).ops; };
  load('<box id="root"><text id="a">A</text><text id="b">B</text></box>');
  const ops = load('<box id="root"><text id="b">B</text><text id="a">A</text></box>');
  assert.equal(ops.filter((o) => o.op === 'CREATE' || o.op === 'REMOVE').length, 0);
  assert.ok(ops.some((o) => o.op === 'PLACE'));
});

test('keyed reconcile: an id repeated by a loop keeps every copy across updates', () => {
  const rt = createRuntime();
  const c = compileDIL('{@body const [n, setN] = DIL.useState(0)}\n<box id="list">{#each ["a", "b", "c"] as x}<checkbox id="cb" label={x} checked={n > 0} onChange={() => setN(n + 1)}/>{/each}</box>');
  const first = rt.load({ code: c.code, constants: c.constants, appData: c.appData }).ops;
  const boxes = first.filter((o) => o.op === 'CREATE' && o.type === 'checkbox');
  assert.equal(boxes.length, 3);
  const fn = first.find((o) => o.op === 'SET' && o.prop === 'onChange').value.fn;
  const ops = rt.invoke(fn, [true]).ops;
  assert.equal(ops.filter((o) => o.op === 'REMOVE').length, 0, 'no copy removed');
  assert.equal(ops.filter((o) => o.op === 'SET' && o.prop === 'checked').length, 3);
});

test('{@body} inside an element is hoisted like a top-level one', () => {
  const c = compileDIL('<box id="b0" gap={3}>\n{@body const [n, setN] = DIL.useState(2)}\n{@body const left = n + 1}\n<text>{left} left</text>\n</box>');
  assert.doesNotThrow(() => new Function('DIL', '__dil', 'GenUI', c.code));
  assert.deepEqual(c.diagnostics, []);
  const out = lines(createRuntime().load(c).ops);
  assert.ok(out.some((l) => l.includes('text "3"')), out.join('\n'));
});

test('{@body} inside {#each} or {#if} is dropped with a diagnostic, and the rest still runs', () => {
  const c = compileDIL('<box>{#each ["a", "b"] as x}{@body const y = x + "!"}<text>{x}</text>{/each}</box>');
  assert.doesNotThrow(() => new Function('DIL', '__dil', 'GenUI', c.code));
  assert.deepEqual(c.diagnostics.map((d) => d.code), ['body_in_block']);
  const out = lines(createRuntime().load(c).ops);
  assert.ok(out.some((l) => l.includes('text "a"')) && out.some((l) => l.includes('text "b"')), out.join('\n'));
});
