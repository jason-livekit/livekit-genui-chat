/*
 * Cell formats and status normalisers (src/renderer/cells.js): how one plain value from the model
 * reads on the Cloud dashboard. Pure functions, so they're checked here without a browser.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CELL_FORMATS, KIND_DOMAINS, NUMBER_FORMATS, STATUS_DOMAINS, STATUS_TO_BADGE, STATUS_TO_INDICATOR,
  callDirection, cellPlan, durationClock, durationSpelled, formatPhone, kindOf, normalizeStatus, shortAge, sipStatus, toDelta, toMs,
} from '../src/renderer/cells.js';
import { CHART_UNITS, DECORATOR_COLOR } from '../src/renderer/tokens.js';

const st = (v, d) => { const s = normalizeStatus(v, d); return [s.status, s.label]; };

test('call statuses read as the Cloud call log reads them, in any case', () => {
  assert.deepEqual(st('completed', 'call'), ['inactive', 'Completed']);
  assert.deepEqual(st('Completed', 'call'), ['inactive', 'Completed']);
  assert.deepEqual(st('connecting', 'call'), ['preparing', 'Connecting']);
  assert.deepEqual(st('FAILED', 'call'), ['failed', 'Failed']);
  assert.deepEqual(st('active', 'call'), ['active', 'Active']);
});

test('egress, ingress, session and number statuses drop their enum prefixes', () => {
  assert.deepEqual(st('EGRESS_LIMIT_REACHED', 'egress'), ['failed', 'Limit Reached']);
  assert.deepEqual(st('egress_complete', 'egress'), ['inactive', 'Complete']);
  assert.deepEqual(st('starting', 'egress'), ['preparing', 'Starting']);
  assert.deepEqual(st('ENDPOINT_PUBLISHING', 'ingress'), ['active', 'Publishing']);
  assert.deepEqual(st('SESSION_CLOSED', 'session'), ['inactive', 'Closed']);
  assert.deepEqual(st('released', 'number'), ['inactive', 'Released']);
});

test('agent statuses carry the Cloud tooltip; worker, run and eval statuses map too', () => {
  const crash = normalizeStatus('CrashLoop', 'agent');
  assert.equal(crash.status, 'failed');
  assert.equal(crash.label, 'Crashloop');
  assert.match(crash.tooltip, /error/);
  assert.equal(normalizeStatus('Sleeping', 'agent').status, 'inactive');
  assert.equal(normalizeStatus('setting up', 'agent').status, 'preparing');
  assert.deepEqual(st('full', 'worker'), ['warning', 'Full']);
  assert.deepEqual(st('generating', 'run'), ['preparing', 'Generating']);
  assert.deepEqual(st('maybe', 'eval'), ['warning', 'Maybe']);
});

test('an unknown status in a domain falls back to the common words, and keeps a readable label', () => {
  assert.deepEqual(st('running', 'call'), ['active', 'Running']);
  assert.deepEqual(st('Degraded'), ['warning', 'Degraded']);
  assert.deepEqual(st('timed_out'), ['failed', 'Timed Out']);
  assert.deepEqual(st('something odd'), [undefined, 'Something Odd']);
  assert.deepEqual(st(''), [undefined, '']);
});

test('every Cloud status state maps onto a Bytes indicator and a badge', () => {
  for (const s of ['preparing', 'active', 'inactive', 'success', 'warning', 'failed']) {
    assert.ok(STATUS_TO_INDICATOR[s], s);
    assert.ok(STATUS_TO_BADGE[s], s);
  }
});

test('durations read as a clock (hours accumulate) and spelled out', () => {
  assert.equal(durationClock(252_000), '4:12');
  assert.equal(durationClock(3_723_000), '1:02:03');
  assert.equal(durationClock(49 * 3_600_000 + 5 * 60_000 + 3000), '49:05:03');
  assert.equal(durationClock(-61_000), '-1:01');
  assert.equal(durationSpelled(616), '616ms');
  assert.equal(durationSpelled(7000), '7s');
  assert.equal(durationSpelled(2 * 86_400_000 + 5 * 60_000 + 3000), '2d 0h 5m 3s');
});

test('times read from ISO strings, epoch ms and numeric strings', () => {
  assert.equal(toMs('2026-10-27T09:14:03Z'), Date.UTC(2026, 9, 27, 9, 14, 3));
  assert.equal(toMs(1_700_000_000_000), 1_700_000_000_000);
  assert.equal(toMs('1700000000000'), 1_700_000_000_000);
  assert.equal(toMs('not a time'), null);
  assert.equal(toMs(null), null);
  const now = Date.UTC(2026, 9, 27, 12, 0);
  assert.equal(shortAge(now - 30_000, now), 'just now');
  assert.equal(shortAge(now - 5 * 60_000, now), '5m ago');
  assert.equal(shortAge(now - 3 * 3_600_000, now), '3h ago');
  assert.equal(shortAge(now - 2 * 86_400_000, now), '2d ago');
  assert.equal(shortAge(now + 4 * 3_600_000, now), 'in 4h');
});

test('phone numbers read internationally; SIP codes get their reason; directions are normalised', () => {
  assert.equal(formatPhone('+14155550123'), '+1 415 555 0123');
  assert.equal(formatPhone('442071838750'), '+44 20 7183 8750');
  assert.equal(formatPhone('sip:alice@example.com'), 'sip:alice@example.com');
  assert.equal(sipStatus(486), '486 Busy Here');
  assert.equal(sipStatus('200'), '200 OK');
  assert.equal(sipStatus('503 Overloaded'), '503 Overloaded');
  assert.equal(sipStatus('busy'), 'busy');
  assert.equal(callDirection('Inbound'), 'inbound');
  assert.equal(callDirection('outgoing'), 'outbound');
  assert.equal(callDirection('sideways'), null);
});

test('categories take the Cloud colours, labels and notes', () => {
  assert.deepEqual(kindOf('agent', 'participant'), { color: 'accent2', label: 'Agent', tooltip: 'A participant representing an agent' });
  assert.equal(kindOf('room_composite', 'egress').label, 'Room Composite');
  assert.equal(kindOf('Room Composite', 'egress').color, 'chart2');
  assert.equal(kindOf('llm', 'model').color, 'llm');
  assert.deepEqual(kindOf('fatal', 'level'), { color: 'serious', label: 'Fatal', pulse: true });
  assert.deepEqual(kindOf('mystery', 'egress'), { color: 'muted', label: 'mystery' });
  for (const d of KIND_DOMAINS) for (const v of ['agent', 'web', 'tts', 'warn']) assert.ok(DECORATOR_COLOR[kindOf(v, d).color], `${d} ${v}`);
});

test('every cell format turns a value into a plan the renderer knows', () => {
  const kinds = new Set(['empty', 'text', 'number', 'time', 'ago', 'duration', 'mono', 'code', 'status', 'direction', 'decorator', 'sipCode', 'tags', 'features', 'meter']);
  const sample = { time: '2026-10-27T09:14:03Z', ago: '2026-10-27T09:14:03Z', duration: 252, phone: '+14155550123', status: 'failed', direction: 'inbound', kind: 'agent', level: 'error', sipCode: 486, tags: ['a', 'b'], features: 'agents, sip', meter: 0.4 };
  for (const f of CELL_FORMATS) {
    const plan = cellPlan(sample[f] ?? 42, { format: f, domain: f === 'kind' ? 'participant' : 'call' });
    assert.ok(kinds.has(plan.kind), `${f} → ${plan.kind}`);
    assert.ok(cellPlan(null, { format: f }).kind === 'empty', `${f} with no value`);
  }
  for (const unit of Object.values(NUMBER_FORMATS)) assert.ok(unit in CHART_UNITS, unit);
});

test('cell plans carry what each part needs', () => {
  assert.deepEqual(cellPlan(0.25, { format: 'percent' }), { kind: 'number', value: 0.25, unit: 'percent' });
  assert.deepEqual(cellPlan('1204', { format: 'number' }), { kind: 'number', value: 1204, unit: 'count' });
  assert.deepEqual(cellPlan('n/a', { format: 'bytes' }), { kind: 'text', text: 'n/a' });
  assert.equal(cellPlan(252, { format: 'duration' }).ms, 252_000);
  assert.equal(cellPlan(616, { format: 'duration', unit: 'ms' }).ms, 616);
  assert.equal(cellPlan('+14155550123', { format: 'phone' }).text, '+1 415 555 0123');
  assert.deepEqual(cellPlan('EGRESS_FAILED', { format: 'status', domain: 'egress' }), { kind: 'status', status: 'failed', label: 'Failed' });
  assert.deepEqual(cellPlan('support, recorded', { format: 'tags' }).tags, ['support', 'recorded']);
  assert.deepEqual(cellPlan(['agents', 'telephony'], { format: 'features' }).features, ['Agents', 'SIP']);
  assert.equal(cellPlan(86, { format: 'meter' }).ratio, 0.86);
  assert.equal(cellPlan('486', { format: 'sipCode' }).text, '486 Busy Here');
  assert.deepEqual(cellPlan({ a: 1 }, {}), { kind: 'text', text: '{"a":1}' });
  assert.equal(cellPlan('x', { format: 'nonsense' }).kind, 'text');
  assert.ok(STATUS_DOMAINS.includes('generic'));
});

test('a loose delta becomes the Cloud StatDelta', () => {
  assert.deepEqual(toDelta({ change: 0.12, worseWhen: 'down', caption: 'vs prev 7d' }), { change: 0.12, worseWhen: 'down', caption: 'vs prev 7d' });
  assert.deepEqual(toDelta({ change: '-0.08' }), { change: -0.08, worseWhen: 'neither', caption: '' });
  assert.deepEqual(toDelta('+12%'), { change: 0.12, worseWhen: 'down', caption: '' }); // default tone: this move is good
  assert.deepEqual(toDelta('−8% vs last week'), { change: -0.08, worseWhen: 'up', caption: 'vs last week' });
  assert.deepEqual(toDelta('+3%', 'serious'), { change: 0.03, worseWhen: 'up', caption: '' });
  assert.equal(toDelta('+3%', 'fg3').worseWhen, 'neither');
  assert.deepEqual(toDelta('new this week'), { change: null, worseWhen: 'neither', caption: 'new this week' });
  assert.equal(toDelta(null), null);
  assert.equal(toDelta({ worseWhen: 'up' }), null);
});
