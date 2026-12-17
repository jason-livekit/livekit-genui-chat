/*
 * A made-up LiveKit Cloud project, "Acme Voice" on the Scale plan, with the data
 * its dashboard shows: agents, sessions, telephony, egress and ingress,
 * inference, usage, billing and limits. One array of plain records per table;
 * schema.js says what each field means, its unit and how it adds up.
 * Deterministic for a seed. Daily tables cover 60 days; calls and sessions, one
 * row each, cover the last 7.
 *
 * The tables agree with each other and share six stories worth finding, kept
 * inside the last week so the per-call and per-session rows show them too
 * (dates for the default today, Friday 2026-10-23):
 *   1. Tue 10-20, 09:00-11:30 UTC: the Twilio "Support line" trunk returns SIP 503s
 *   2. Wed 10-21: Milo deploys v14, LLM slower and KeyError 'customer_id'; v15 rolls back on Thu 10-22
 *   3. "Sales overflow" (Telnyx) fails more than "Sales dialer", worst 10-08..10-12
 *   4. Tue 10-13: openai/gpt-4.1-mini times out (support agents)
 *   5. Tuesday and Thursday webinars: an RTMP ingress and a web egress recording
 *   6. Otto is deploying right now (v9 to v10)
 * Voices: a library of text-to-speech voices to pick from, and the project's own
 * cloned voices; every agent with a TTS model names the voice it speaks with.
 */
import { rng, helpers, round1, round2, clamp } from './random.js';

const DAY = 86_400_000;
const DAYS = 60;
const RECENT = 7; // days of per-call and per-session rows

const TYPES = {
  'inbound support': { names: ['Ava', 'Milo', 'June'], sessions: 140, minutes: 4.5, turns: 14, interrupt: 0.09, e2e: 850, eot: 450, llm: 320, channel: 'phone', stack: ['deepgram/nova-3', 'openai/gpt-4.1-mini', 'cartesia/sonic-3'], inferencePerMin: 0.07, telephonyPerMin: 0.003 },
  'outbound sales': { names: ['Rex', 'Nova', 'Ezra'], sessions: 45, minutes: 9, turns: 18, interrupt: 0.13, e2e: 950, eot: 500, llm: 380, channel: 'phone', stack: ['assemblyai/universal-streaming', 'openai/gpt-5-mini', 'cartesia/sonic-3'], inferencePerMin: 0.04, telephonyPerMin: 0.003 },
  receptionist: { names: ['Iris', 'Otto', 'Lena'], sessions: 90, minutes: 2.2, turns: 7, interrupt: 0.06, e2e: 700, eot: 300, llm: 260, channel: 'phone', stack: ['deepgram/nova-3', 'google/gemma-4-31b-it', 'inworld/inworld-tts-2'], inferencePerMin: 0.02, telephonyPerMin: 0.01 },
  assistant: { names: ['Sage', 'Theo', 'Wren'], sessions: 70, minutes: 6, turns: 12, interrupt: 0.11, e2e: 650, eot: 350, llm: 420, channel: 'web', stack: ['', 'openai/gpt-realtime-mini', ''], inferencePerMin: 0.0216, telephonyPerMin: 0 },
};
const REGION = { Nova: 'us-west', Lena: 'us-west', June: 'eu-central', Sage: 'us-west', Theo: 'us-west', Wren: 'us-west' };

// Phone routes: five SIP trunks plus the project's own LiveKit numbers. Weekday volumes.
const ROUTES = [
  { trunk: 'Support line', provider: 'Twilio', direction: 'Inbound', calls: 273, failed: 7, avgSec: 270, agents: ['Ava', 'Milo'], rule: 'Support US', support: true },
  { trunk: 'After-hours overflow', provider: 'Telnyx', direction: 'Inbound', calls: 14, failed: 0.6, avgSec: 270, agents: ['Ava', 'Milo'], rule: 'Support US', support: true },
  { trunk: 'EU support', provider: 'Vonage', direction: 'Inbound', calls: 144, failed: 3.5, avgSec: 270, agents: ['June'], rule: 'Support EU', support: true },
  { trunk: 'LiveKit phone numbers', provider: 'LiveKit', direction: 'Inbound', calls: 277, failed: 6, avgSec: 132, agents: ['Iris', 'Otto', 'Lena'], rule: 'Front desk' },
  { trunk: 'Sales dialer', provider: 'Twilio', direction: 'Outbound', calls: 125, failed: 35, avgSec: 540, agents: ['Rex', 'Nova'] },
  { trunk: 'Sales overflow', provider: 'Telnyx', direction: 'Outbound', calls: 70, failed: 25, avgSec: 540, agents: ['Ezra'] },
];
const SIP_TEXT = { 200: 'OK', 403: 'Forbidden', 404: 'Not Found', 408: 'Request Timeout', 480: 'Temporarily Unavailable', 486: 'Busy Here', 487: 'Request Terminated', 500: 'Internal Server Error', 503: 'Service Unavailable', 603: 'Decline' };
const SIP_ERROR = { 403: 'trunk rejected: source address not allowed', 404: 'no dispatch rule matched', 408: 'INVITE timed out', 480: 'callee temporarily unavailable', 486: 'sip status 486: Busy Here', 487: 'caller hung up before answer', 500: 'agent did not join within 10s', 503: 'trunk returned 503 Service Unavailable', 603: 'callee declined' };
const INBOUND_FAILS = { 480: 30, 487: 25, 404: 12, 403: 10, 408: 10, 503: 8, 500: 5 };
const OUTBOUND_FAILS = { 480: 32, 486: 30, 603: 14, 404: 9, 487: 7, 408: 4, 503: 4 };

// LiveKit Inference models: unit prices on the Scale plan
const MODELS = {
  'deepgram/nova-3': { provider: 'Deepgram', component: 'STT', p50: 150, p95: 260, perMin: 0.0042 },
  'deepgram/nova-3-multi': { provider: 'Deepgram', component: 'STT', p50: 180, p95: 300, perMin: 0.005 },
  'assemblyai/universal-streaming': { provider: 'AssemblyAI', component: 'STT', p50: 170, p95: 290, perMin: 0.0025 },
  'openai/gpt-4.1-mini': { provider: 'OpenAI', component: 'LLM', p50: 320, p95: 620, perMIn: 0.4, perMOut: 1.6, perMCached: 0.1 },
  'openai/gpt-5-mini': { provider: 'OpenAI', component: 'LLM', p50: 380, p95: 700, perMIn: 0.25, perMOut: 2, perMCached: 0.025 },
  'google/gemma-4-31b-it': { provider: 'Google', component: 'LLM', p50: 260, p95: 480, perMIn: 0.1, perMOut: 0.4, perMCached: 0.05 },
  'cartesia/sonic-3': { provider: 'Cartesia', component: 'TTS', p50: 110, p95: 210, perMChars: 37.5 },
  'inworld/inworld-tts-2': { provider: 'Inworld', component: 'TTS', p50: 140, p95: 260, perMChars: 15 },
  'openai/gpt-realtime-mini': { provider: 'OpenAI', component: 'Realtime', p50: 420, p95: 820, perMin: 0.0216 },
};

const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const isoTime = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';

export function makeProjectData(seed = 1, today = '2026-10-23') {
  const R = helpers(rng(seed));
  const { chance, jit, int, pick, weighted, logn, id } = R;
  const end = Date.parse(today + 'T00:00:00Z');
  const daysAgo = (n) => iso(end - n * DAY);
  const days = Array.from({ length: DAYS }, (_, i) => {
    const ms = end - (DAYS - 1 - i) * DAY;
    const wd = new Date(ms).getUTCDay();
    const weekend = wd === 0 || wd === 6;
    return { i, ms, t: iso(ms), wd, weekend, scale: (weekend ? 0.45 : 1) * (1 - 0.0025 * (DAYS - 1 - i)) };
  });
  const recent = days.slice(-RECENT);
  // the stories, relative to today
  const OUTAGE = daysAgo(3), BAD_DEPLOY = daysAgo(2), ROLLBACK = daysAgo(1), LLM_TIMEOUTS = daysAgo(10);
  const overflowBad = (t) => t >= daysAgo(15) && t <= daysAgo(11);
  // a time of day, busiest in US business hours (14:00-23:00 UTC)
  const timeIn = (dayMs) => dayMs + (chance(0.7) ? int(14 * 60, 23 * 60) : int(0, 24 * 60 - 1)) * 60_000 + int(0, 59) * 1000;

  // ---------------------------------------------------------------- agents and deployments
  const agents = [];
  for (const [type, T] of Object.entries(TYPES)) {
    T.names.forEach((name, i) => {
      const cloud = T.channel === 'phone';
      const [stt, llm, tts] = T.stack;
      agents.push({
        id: `${type.split(' ')[0]}-${i + 1}`, name, type, channel: T.channel, hosting: cloud ? 'LiveKit Cloud' : 'self-hosted',
        cloudAgentId: cloud ? id('CA_') : '', status: cloud ? 'Running' : 'Online', region: REGION[name] ?? 'us-east',
        version: '', lastDeployedAt: '', concurrentSessions: 0, workers: cloud ? int(2, 4) : int(2, 3),
        sttModel: name === 'June' ? 'deepgram/nova-3-multi' : stt, llmModel: llm, ttsModel: tts,
        dispatchRule: { 'inbound support': name === 'June' ? 'Support EU' : 'Support US', receptionist: 'Front desk', 'outbound sales': name === 'Rex' ? 'Sales callbacks' : '' }[type] ?? '',
        createdAt: isoTime(Date.parse('2026-03-01') + int(0, 150) * DAY),
      });
    });
  }
  const CHANGES = ['Tighten greeting prompt', 'Add order lookup tool', "Switch TTS voice to 'warm'", 'Shorter hold message', 'Retry failed tool calls', 'Handle voicemail detection', 'Update returns policy', 'Lower interruption threshold', 'Add appointment booking tool', 'Bump livekit-agents to 1.4', 'Fix transfer to human desk', 'Trim system prompt'];
  const MEMBERS = ['Jordan Lee', 'Priya Raman', 'Sam Ortiz', 'Mei Chen', 'CI deploys'];
  const deployments = [];
  for (const a of agents.filter((x) => x.hosting === 'LiveKit Cloud')) {
    const weekdays = days.filter((d) => !d.weekend && d.t < BAD_DEPLOY).map((d) => d);
    const n = int(3, 8);
    const picked = [...new Set(Array.from({ length: n }, () => pick(weekdays)))].sort((x, y) => x.ms - y.ms);
    let v = int(3, 20);
    if (a.name === 'Milo') v = 14 - picked.length;
    if (a.name === 'Otto') v = 10 - picked.length;
    const rows = picked.map((d) => ({ version: `v${v++}`, agent: a.name, agentType: a.type, t: d.t, deployedAt: isoTime(d.ms + int(15, 23) * 3600_000), status: 'Replaced', deployedBy: pick(MEMBERS), buildSeconds: int(45, 240), region: a.region, change: pick(CHANGES) }));
    if (a.name === 'Milo') rows.push(
      { version: 'v14', agent: a.name, agentType: a.type, t: BAD_DEPLOY, deployedAt: `${BAD_DEPLOY}T16:20:00Z`, status: 'Rolled back', deployedBy: 'Priya Raman', buildSeconds: 132, region: a.region, change: 'Look up customer before greeting' },
      { version: 'v15', agent: a.name, agentType: a.type, t: ROLLBACK, deployedAt: `${ROLLBACK}T09:05:00Z`, status: 'Live', deployedBy: 'Priya Raman', buildSeconds: 118, region: a.region, change: 'Roll back to v13' });
    if (a.name === 'Otto') rows.push({ version: 'v10', agent: a.name, agentType: a.type, t: today, deployedAt: `${today}T15:42:00Z`, status: 'Deploying', deployedBy: 'Mei Chen', buildSeconds: 0, region: a.region, change: 'Add appointment booking tool' });
    rows.forEach((x) => { if (x.status === 'Replaced' && chance(0.04)) x.status = 'Build failed'; });
    const live = a.name === 'Otto' ? rows.at(-2) : rows.at(-1);
    if (live.status !== 'Rolled back') live.status = 'Live';
    a.version = live.version;
    a.lastDeployedAt = rows.at(-1).deployedAt;
    if (a.name === 'Otto') a.status = 'Deploying';
    deployments.push(...rows);
  }
  for (const a of agents) if (!a.version) a.version = `v${int(2, 9)}`;

  // ---------------------------------------------------------------- activity: daily per agent
  const activity = [];
  for (const d of days) {
    for (const a of agents) {
      const T = TYPES[a.type];
      const realtime = a.type === 'assistant';
      const sessions = Math.round(jit(T.sessions * d.scale, 0.25));
      const minutes = Math.round(sessions * jit(T.minutes, 0.2));
      const turns = Math.round(sessions * jit(T.turns, 0.2));
      const badDay = a.name === 'Milo' && d.t === BAD_DEPLOY;
      const errorRate = badDay ? 0.06 : a.name === 'Milo' && d.t === ROLLBACK ? 0.02 : 0.003;
      const transferred = a.type === 'outbound sales' ? 0 : Math.round(sessions * jit(0.08, 0.5));
      const dropped = Math.round(sessions * jit(0.04, 0.5));
      const voicemail = a.type === 'outbound sales' ? Math.round(sessions * jit(0.2, 0.3)) : 0;
      const timeouts = d.t === LLM_TIMEOUTS && a.type === 'inbound support';
      const e2eP50Ms = Math.round(jit(T.e2e, 0.1) + (badDay ? 250 : 0) + (timeouts ? 80 : 0));
      const cloudMinutes = a.hosting === 'LiveKit Cloud' ? minutes : 0;
      activity.push({
        t: d.t, agent: a.name, type: a.type, channel: T.channel, sessions, minutes, turns,
        interruptions: Math.round(turns * jit(T.interrupt, 0.3)),
        llmTokens: Math.round(minutes * (realtime ? 3920 : 3175)),
        ttsCharacters: realtime ? 0 : Math.round(minutes * jit(600, 0.1)),
        sttMinutes: realtime ? 0 : minutes,
        errors: Math.round(sessions * jit(errorRate, 0.3)),
        completed: sessions - transferred - dropped - voicemail, transferred, dropped, voicemail,
        e2eP50Ms, e2eP95Ms: Math.round(e2eP50Ms * jit(1.8, 0.1) + (timeouts ? 500 : 0)),
        joinLatencyMs: Math.round(clamp(jit(520, 0.35), 350, 900)),
        uptimePercent: badDay ? 97.9 : round2(99.6 + 0.4 * R.r()),
        avgLoad: round2(d.weekend ? jit(0.2, 0.5) : jit(0.45, 0.33)),
        costUsd: round2(cloudMinutes * 0.01 + minutes * T.inferencePerMin + minutes * T.telephonyPerMin),
      });
    }
  }
  const outcomes = agents.map((a) => {
    const rows = activity.filter((x) => x.agent === a.name);
    const total = (k) => rows.reduce((s, x) => s + x[k], 0);
    return { agent: a.name, type: a.type, completed: total('completed'), transferred: total('transferred'), dropped: total('dropped'), voicemail: total('voicemail') };
  });

  // ---------------------------------------------------------------- latency: sampled turns, last 14 days
  const latency = [];
  for (const a of agents) {
    const T = TYPES[a.type];
    const realtime = a.type === 'assistant';
    for (let k = 0; k < 80; k++) {
      const day = days[DAYS - 1 - int(0, 13)];
      const stt = realtime ? 0 : Math.round(jit(a.name === 'June' ? 180 : 150, 0.3));
      const eot = Math.round(jit(T.eot, 0.3));
      const llm = Math.round(jit(T.llm, 0.35) + (chance(0.05) ? 400 : 0)
        + (a.name === 'Milo' && (day.t === BAD_DEPLOY || day.t === ROLLBACK) ? 250 : 0)
        + (a.type === 'inbound support' && day.t === LLM_TIMEOUTS ? 500 : 0));
      const tts = realtime ? 0 : Math.round(jit(a.type === 'receptionist' ? 140 : 110, 0.3));
      const tool = chance(a.type === 'outbound sales' ? 0.25 : 0.15) ? int(150, 1500) : 0;
      latency.push({ agent: a.name, type: a.type, day: day.t, at: isoTime(timeIn(day.ms)), stt, eot, llm, tts, tool, total: stt + llm + tts, e2e: eot + llm + tts + tool, interrupted: chance(0.1) ? 1 : 0 });
    }
  }

  // ---------------------------------------------------------------- telephony: daily per route, then each recent call
  const callsDaily = [];
  const trunkIds = Object.fromEntries(ROUTES.map((r) => [r.trunk, r.provider === 'LiveKit' ? '' : id('ST_')]));
  for (const d of days) {
    for (const rt of ROUTES) {
      const calls = Math.max(1, Math.round(jit(rt.calls * d.scale, 0.15)));
      let failedCalls = Math.round(jit(rt.failed * d.scale, 0.4));
      if (rt.trunk === 'Support line' && d.t === OUTAGE) failedCalls = 38;
      if (rt.trunk === 'Sales overflow' && overflowBad(d.t)) failedCalls = Math.round(calls * 0.36);
      failedCalls = Math.min(failedCalls, calls);
      const answeredCalls = calls - failedCalls;
      const avgCallSeconds = Math.round(jit(rt.avgSec, 0.15));
      callsDaily.push({
        t: d.t, trunk: rt.trunk, trunkId: trunkIds[rt.trunk], direction: rt.direction, provider: rt.provider,
        calls, answeredCalls, failedCalls, failureRate: round1((failedCalls / calls) * 100),
        minutes: Math.round((answeredCalls * avgCallSeconds) / 60), avgCallSeconds,
        transferredCalls: rt.support ? Math.round(answeredCalls * jit(0.06, 0.4)) : 0,
        peakConcurrentCalls: Math.max(1, Math.round(jit(6 * d.scale * (rt.calls / 150), 0.3))),
        pickupP95Ms: rt.direction === 'Inbound' ? (rt.trunk === 'Support line' && d.t === OUTAGE ? 4000 : Math.round(jit(2300, 0.12))) : 0,
      });
    }
  }
  const CALLER_IDS = { 'Sales dialer': '+16465550170', 'Sales overflow': '+16465550171' };
  const TRUNK_NUMBERS = { 'Support line': '+14155550140', 'After-hours overflow': '+14155550150', 'EU support': '+442079460321', 'LiveKit phone numbers': '+16285550142' };
  const fakeNumber = (country) => (country === 'GB' ? `+4420794${int(10000, 99999)}` : country === 'DE' ? `+4930${int(1000000, 9999999)}` : `+1${pick(['415', '212', '312', '512', '206', '617', '305', '416'])}555${String(int(100, 9999)).padStart(4, '0')}`);
  const calls = [];
  const sessions = [];
  for (const d of recent) {
    for (const rt of ROUTES) {
      const daily = callsDaily.find((x) => x.t === d.t && x.trunk === rt.trunk);
      const outbound = rt.direction === 'Outbound';
      for (let k = 0; k < daily.calls; k++) {
        const failed = k < daily.failedCalls ? 1 : 0;
        const outage = failed && rt.trunk === 'Support line' && d.t === OUTAGE && k < 32;
        const startMs = outage ? Date.parse(`${d.t}T09:00:00Z`) + int(0, 150) * 60_000 : timeIn(d.ms);
        const code = failed ? (outage ? 503 : Number(weighted(outbound ? (rt.trunk === 'Sales overflow' && overflowBad(d.t) ? { ...OUTBOUND_FAILS, 503: 20, 408: 14 } : OUTBOUND_FAILS) : INBOUND_FAILS))) : 200;
        const durationSeconds = failed ? 0 : Math.round(clamp(logn(rt.avgSec, 0.6), 5, 3600));
        const agent = pick(rt.agents);
        const a = agents.find((x) => x.name === agent);
        const transferred = !failed && rt.support && chance(0.06) ? 1 : 0;
        const country = rt.trunk === 'EU support' ? weighted({ GB: 50, DE: 40, FR: 10 }) : weighted({ US: 88, CA: 8, MX: 2, GB: 2 });
        const live = !failed && d.t === today && chance(0.004);
        const sessionId = failed ? '' : id('RS_');
        const roomName = failed ? '' : rt.trunk === 'LiveKit phone numbers' ? `call-desk-${id('', 4)}` : outbound ? `callback-${id('', 4)}` : `call-support-${id('', 4)}`;
        const call = {
          callId: id('SCL_'), t: d.t, startedAt: isoTime(startMs), endedAt: live ? '' : isoTime(startMs + durationSeconds * 1000 + (failed ? int(1, 30) * 1000 : 0)),
          durationSeconds, minutes: Math.ceil(durationSeconds / 60), direction: rt.direction,
          status: failed ? 'Failed' : live ? 'Active' : 'Closed', answered: failed ? 0 : 1, failed, transferred,
          from: outbound ? CALLER_IDS[rt.trunk] : fakeNumber(country), to: outbound ? fakeNumber('US') : TRUNK_NUMBERS[rt.trunk],
          trunk: rt.trunk, trunkId: trunkIds[rt.trunk], provider: rt.provider, trunkType: rt.provider === 'LiveKit' ? 'LiveKit number' : 'third-party',
          numberType: rt.provider === 'LiveKit' && chance(0.05) ? 'toll-free' : outbound && chance(0.2) ? 'mobile' : 'local',
          dispatchRule: rt.rule ?? '', agent, agentType: a.type, sessionId, roomName,
          region: rt.trunk === 'EU support' ? 'eu-central' : a.region === 'us-west' || chance(0.2) ? 'us-west' : 'us-east',
          codec: rt.trunk === 'EU support' ? weighted({ PCMA: 70, G722: 20, Opus: 10 }) : weighted({ PCMU: 76, G722: 14, Opus: 8, PCMA: 2 }),
          transport: weighted({ UDP: 72, TLS: 18, TCP: 10 }), encrypted: 0,
          sipResponse: code, sipResponseText: SIP_TEXT[code], error: failed ? SIP_ERROR[code] : '',
          disconnectReason: failed ? ({ 486: 'busy', 480: 'no answer', 603: 'declined', 503: 'trunk failure', 404: 'no dispatch rule', 408: 'no answer', 487: 'caller hung up' }[code] ?? 'trunk failure')
            : transferred ? 'transferred' : weighted({ 'caller hung up': 55, 'agent hung up': 37, 'media timeout': 1 }),
          transferTo: transferred ? '+14155550100' : '', transferStatus: transferred ? (chance(0.92) ? 'success' : 'failed') : '',
          pickupMs: !failed && !outbound ? Math.round(clamp(logn(1100, 0.4), 600, 6000)) : 0,
          country,
        };
        call.encrypted = call.transport === 'TLS' ? 1 : 0;
        calls.push(call);
        if (!failed) sessions.push(sessionFor(call, a, d));
      }
    }
    // web sessions with the self-hosted assistants, and a few rooms with no agent
    for (const a of agents.filter((x) => x.channel === 'web')) {
      const n = activity.find((x) => x.t === d.t && x.agent === a.name).sessions;
      for (let k = 0; k < n; k++) sessions.push(sessionFor(null, a, d));
    }
    for (let k = 0, n = Math.round(30 * d.scale); k < n; k++) sessions.push(sessionFor(null, null, d));
  }

  function sessionFor(call, a, d) {
    const T = a ? TYPES[a.type] : null;
    const startMs = call ? Date.parse(call.startedAt) + int(1, 3) * 1000 : timeIn(d.ms);
    const durationMinutes = call ? round1(Math.max(0.2, call.durationSeconds / 60)) : round1(clamp(logn(T ? T.minutes : 25, 0.6), 0.2, 120));
    const live = call ? call.status === 'Active' : d.t === today && chance(0.004);
    const turns = T ? Math.max(1, Math.round(jit(T.turns, 0.25))) : 0;
    const outcome = !a ? '' : call?.transferred ? 'transferred' : a.type === 'outbound sales' && chance(0.2) ? 'voicemail' : chance(0.04) ? 'dropped' : 'completed';
    const bad = a?.name === 'Milo' && (d.t === BAD_DEPLOY || d.t === ROLLBACK);
    const TAGS = { 'inbound support': { 'order-status': 30, billing: 22, returns: 12, 'after-hours': 8, vip: 3 }, 'outbound sales': { 'lead-qualified': 40, 'follow-up': 30, vip: 5 }, receptionist: { appointment: 50, directions: 20, 'after-hours': 8 }, assistant: { onboarding: 30, billing: 20, 'how-to': 25 } };
    const tags = !a || chance(0.25) ? '' : [weighted(TAGS[a.type]), ...(outcome === 'transferred' ? ['escalated'] : [])].join(', ');
    const nonAgentRoom = !a ? pick(['standup-bridge', 'design-review', `webinar-${d.t}`, 'support-shadowing']) : '';
    return {
      sessionId: call?.sessionId || id('RS_'), t: d.t, startedAt: isoTime(startMs), endedAt: live ? '' : isoTime(startMs + durationMinutes * 60_000),
      durationMinutes, roomName: call?.roomName || nonAgentRoom || `assistant-u_${id('', 5).toLowerCase()}`,
      status: live ? 'Active' : 'Closed',
      participants: !a ? int(3, 12) : Number(weighted({ 2: 84, 3: 11, 1: 3, 4: 2 })),
      agent: a?.name ?? '', agentType: a?.type ?? '', channel: call ? 'phone' : a ? 'web' : 'other',
      hasAgent: a ? 1 : 0, hasTelephony: call ? 1 : 0, hasEgress: chance(0.1) ? 1 : 0, hasIngress: nonAgentRoom.startsWith('webinar') ? 1 : 0,
      callId: call?.callId ?? '', outcome,
      endReason: !a ? 'room idle timeout' : outcome === 'transferred' ? 'transferred' : weighted({ 'caller hung up': 54, 'agent ended call': 35, 'connection lost': 3, 'room idle timeout': 3, 'agent error': bad ? 6 : 1 }),
      turns, interruptions: Math.round(turns * (T ? jit(T.interrupt, 0.5) : 0)),
      e2eMedianMs: T ? Math.round(jit(T.e2e, 0.2) + (bad ? 250 : 0)) : 0,
      llmTokens: T ? Math.round(durationMinutes * 3175) : 0, ttsCharacters: T && a.type !== 'assistant' ? Math.round(durationMinutes * 600) : 0,
      tags, country: call ? call.country : weighted({ US: 72, CA: 8, GB: 6, DE: 4, MX: 3, IN: 2, AU: 2, BR: 3 }),
      region: call ? call.region : weighted({ 'us-east': 55, 'us-west': 25, 'eu-central': 14, 'ap-south': 3, 'sa-east': 3 }),
      connectionQuality: weighted({ excellent: 78, good: 19, poor: 3 }),
    };
  }
  // live sessions right now, per agent
  for (const a of agents) a.concurrentSessions = sessions.filter((s) => s.agent === a.name && s.status === 'Active').length + (a.hosting === 'LiveKit Cloud' ? int(0, 3) : int(0, 2));

  // ---------------------------------------------------------------- egress and ingress
  const egress = [];
  const ingress = [];
  const webinar = (d) => d.wd === 2 || d.wd === 4;
  for (const d of days) {
    const n = Math.round(d.weekend ? int(15, 25) : int(40, 55) * d.scale);
    for (let k = 0; k < n; k++) {
      const type = k === 0 && webinar(d) ? 'Web' : weighted({ 'Room composite': 62, Track: 19, Participant: 13, 'Track composite': 6 });
      const audioOnly = type === 'Web' ? 0 : chance(0.75) ? 1 : 0;
      const durationMinutes = round1(type === 'Web' ? int(45, 90) : clamp(logn(5, 0.7), 0.3, 60));
      const status = d.t === today && k >= n - 1 ? 'Active' : weighted({ Complete: 925, Failed: 35, Aborted: 20, 'Limit reached': 10, Starting: 3 });
      const destination = type === 'Web' ? (chance(0.5) ? 'RTMP stream' : 'HLS segments') : weighted({ S3: 88, 'Google Cloud Storage': 6, 'HLS segments': 6 });
      const startMs = type === 'Web' ? Date.parse(`${d.t}T17:00:00Z`) : timeIn(d.ms);
      const billable = type === 'Track' ? 0 : 1;
      const phone = pick(agents.filter((x) => x.channel === 'phone'));
      egress.push({
        egressId: id('EG_'), t: d.t, startedAt: isoTime(startMs), endedAt: status === 'Active' ? '' : isoTime(startMs + durationMinutes * 60_000), durationMinutes,
        type, status, source: type === 'Track' ? id('TR_') : type === 'Web' ? `webinar-${d.t}` : `call-support-${id('', 4)}`,
        destination, destinationUrl: destination === 'RTMP stream' ? 'rtmp://a.rtmp.youtube.com/live2/••••' : destination === 'S3' ? `s3://acme-call-recordings/${d.t.replaceAll('-', '/')}/${id('RS_')}.ogg` : destination === 'Google Cloud Storage' ? `gs://acme-qa/${id('', 8)}.mp4` : `s3://acme-webinars/${d.t}/index.m3u8`,
        outputType: destination === 'RTMP stream' ? 'stream' : destination === 'HLS segments' ? 'segments' : 'file',
        fileType: destination === 'HLS segments' ? 'HLS' : audioOnly ? (chance(0.95) ? 'OGG' : 'MP3') : 'MP4',
        audioOnly, billable, billableMinutes: billable ? durationMinutes : 0,
        sizeMB: round1(durationMinutes * (audioOnly ? 0.5 : 22)),
        sessionId: type === 'Web' ? '' : id('RS_'), agent: type === 'Web' ? '' : phone.name,
        error: status === 'Failed' ? weighted({ 'S3 upload failed: AccessDenied': 40, 'egress timed out waiting for room': 25, 'RTMP connection refused': 20, 'pipeline frozen': 15 }) : '',
      });
    }
    const streams = webinar(d) ? [{ name: 'Weekly product webinar', input: 'RTMP', minutes: int(90, 150) }] : [];
    if (!d.weekend && chance(0.15)) streams.push({ name: pick(['Partner demo stream', 'Support training replay', 'Lobby camera']), input: pick(['WHIP', 'URL', 'WHIP']), minutes: int(1, 5) });
    for (const s of streams) {
      const startMs = s.name === 'Weekly product webinar' ? Date.parse(`${d.t}T16:55:00Z`) : timeIn(d.ms);
      const status = d.t === today && s.name === 'Weekly product webinar' ? 'Publishing' : weighted({ Complete: 82, Error: 7, Inactive: 6, Buffering: 2 });
      const transcoded = s.input === 'WHIP' ? 0 : 1;
      ingress.push({
        ingressId: `IN_${s.name.length.toString(36)}${id('', 10)}`, name: s.name, t: d.t, startedAt: isoTime(startMs), endedAt: status === 'Publishing' ? '' : isoTime(startMs + s.minutes * 60_000),
        durationMinutes: s.minutes, inputType: s.input, status, roomName: s.name === 'Weekly product webinar' ? `webinar-${d.t}` : `ingress-${id('', 4).toLowerCase()}`,
        sessionId: id('RS_'), transcoded, audioOnly: chance(0.1) ? 1 : 0, billableMinutes: transcoded ? s.minutes : 0, region: pick(['us-east', 'us-west']),
        error: status === 'Error' ? pick(['input stream ended unexpectedly', 'unsupported codec: HEVC', 'stream key already in use']) : '',
      });
    }
  }

  // ---------------------------------------------------------------- inference: daily per model, from each agent's stack
  const inference = [];
  const usersOf = (m) => agents.filter((a) => [a.sttModel, a.llmModel, a.ttsModel].includes(m)).map((a) => a.name).join(', ');
  for (const d of days) {
    const rows = activity.filter((x) => x.t === d.t);
    for (const [model, M] of Object.entries(MODELS)) {
      const using = rows.filter((x) => { const a = agents.find((y) => y.name === x.agent); return [a.sttModel, a.llmModel, a.ttsModel].includes(model); });
      const minutes = using.reduce((s, x) => s + x.minutes, 0);
      const sessionsN = using.reduce((s, x) => s + x.sessions, 0);
      const turns = using.reduce((s, x) => s + x.turns, 0);
      const realtime = M.component === 'Realtime';
      const llm = M.component === 'LLM' || realtime;
      const inputTokens = llm ? Math.round(minutes * (realtime ? 3200 : 3000)) : 0;
      const outputTokens = llm ? Math.round(minutes * (realtime ? 720 : 175)) : 0;
      const cachedTokens = Math.round(inputTokens * (realtime ? 0.8 : 0.55));
      const ttsCharacters = M.component === 'TTS' ? Math.round(minutes * 600) : 0;
      const requests = M.component === 'STT' ? sessionsN : turns;
      const timeouts = model === 'openai/gpt-4.1-mini' && d.t === LLM_TIMEOUTS;
      const costUsd = M.perMin ? minutes * M.perMin
        : M.perMChars ? (ttsCharacters / 1e6) * M.perMChars
          : ((inputTokens - cachedTokens) * M.perMIn + cachedTokens * M.perMCached + outputTokens * M.perMOut) / 1e6;
      inference.push({
        t: d.t, model, provider: M.provider, component: M.component, agents: usersOf(model), requests,
        latencyP50Ms: Math.round(jit(M.p50, 0.08) + (timeouts ? 150 : 0)), latencyP95Ms: timeouts ? 1400 : Math.round(jit(M.p95, 0.1)),
        sttMinutes: M.component === 'STT' ? minutes : 0, inputTokens, outputTokens, cachedTokens, ttsCharacters,
        errors: Math.round(requests * (timeouts ? 0.02 : jit(0.003, 0.6))), costUsd: round2(costUsd),
      });
    }
  }

  // ---------------------------------------------------------------- connections: daily WebRTC clients
  const connections = [];
  const PLATFORMS = { Python: 0.78, JavaScript: 0.12, Swift: 0.04, Android: 0.03, 'React Native': 0.02, Flutter: 0.01 };
  const CONN = { UDP: { p: 0.86, ms: 300, q: 4.5, loss: 0.25, fail: 0.004 }, TCP: { p: 0.08, ms: 470, q: 4.2, loss: 0.4, fail: 0.007 }, TURN: { p: 0.06, ms: 700, q: 3.9, loss: 1, fail: 0.015 } };
  const COUNTRIES = { 'United States': [0.82, 'us-east'], Germany: [0.07, 'eu-central'], Canada: [0.03, 'us-east'], 'United Kingdom': [0.03, 'eu-central'], India: [0.02, 'ap-south'], Mexico: [0.01, 'us-west'], Australia: [0.01, 'ap-south'], Brazil: [0.01, 'sa-east'] };
  for (const d of days) {
    const total = 1300 * d.scale;
    for (const [platform, pp] of Object.entries(PLATFORMS)) for (const [connectionType, C] of Object.entries(CONN)) for (const [country, [pc, region]] of Object.entries(COUNTRIES)) {
      const expected = total * pp * C.p * pc;
      if (expected < 2) continue;
      const n = Math.max(1, Math.round(jit(expected, 0.2)));
      connections.push({
        t: d.t, platform, connectionType, country, region, connections: n,
        failedConnections: Math.round(n * C.fail * (d.t === OUTAGE ? 2.5 : 1) * jit(1, 0.5)),
        participantMinutes: Math.round(n * jit(4.6, 0.2)), avgConnectMs: Math.round(jit(C.ms, 0.25)),
        qualityScore: round1(clamp(jit(C.q, 0.04), 1, 5)), packetLossPercent: round2(jit(C.loss, 0.5)),
      });
    }
  }

  // ---------------------------------------------------------------- usage: project-wide daily totals
  const usage = days.map((d) => {
    const act = activity.filter((x) => x.t === d.t);
    const routes = callsDaily.filter((x) => x.t === d.t);
    const eg = egress.filter((x) => x.t === d.t);
    const ing = ingress.filter((x) => x.t === d.t);
    const inf = inference.filter((x) => x.t === d.t);
    const conn = connections.filter((x) => x.t === d.t);
    const sum = (rows, k) => rows.reduce((s, x) => s + x[k], 0);
    const agentSessions = sum(act, 'sessions');
    const roomSessions = Math.round(agentSessions / 0.97);
    const agentSessionMinutes = sum(act.filter((x) => x.channel === 'phone'), 'minutes');
    const inboundMinutes = sum(routes.filter((x) => x.direction === 'Inbound'), 'minutes');
    const outboundMinutes = sum(routes.filter((x) => x.direction === 'Outbound'), 'minutes');
    const inferenceCostUsd = round2(sum(inf, 'costUsd'));
    const egressMinutes = round1(sum(eg, 'billableMinutes'));
    const spike = [OUTAGE, BAD_DEPLOY, LLM_TIMEOUTS].includes(d.t);
    const connTotal = sum(conn, 'connections');
    return {
      t: d.t, roomSessions, sessionsWithAgents: agentSessions, sessionsWithTelephony: sum(act.filter((x) => x.channel === 'phone'), 'sessions'),
      uniqueParticipants: Math.round(roomSessions * jit(1.9, 0.05)), peakParticipants: Math.round(jit(41 * d.scale, 0.15)),
      avgRoomSize: round1(jit(2.15, 0.03)), avgSessionMinutes: round1(sum(act, 'minutes') / agentSessions),
      connectionSuccessPercent: round1(connTotal ? 100 * (1 - sum(conn, 'failedConnections') / connTotal) : 100),
      participantMinutes: sum(act.filter((x) => x.channel === 'web'), 'minutes') * 2 + Math.round(jit(200 * d.scale, 0.2)),
      agentSessionMinutes, peakAgentSessions: Math.round(jit(20 * d.scale, 0.2)),
      inboundMinutes, outboundMinutes, sipCalls: sum(routes, 'calls'), failedCalls: sum(routes, 'failedCalls'), peakCalls: Math.round(jit(18 * d.scale, 0.2)),
      downstreamGB: round2(jit(7.5 * d.scale, 0.2)), upstreamGB: round2(jit(3.3 * d.scale, 0.2)),
      egressCount: eg.length, egressMinutes, trackEgressMinutes: round1(sum(eg.filter((x) => !x.billable), 'durationMinutes')),
      ingressCount: ing.length, ingressMinutes: sum(ing, 'billableMinutes'),
      sttMinutes: sum(inf, 'sttMinutes'), llmTokens: sum(inf, 'inputTokens') + sum(inf, 'outputTokens'), ttsCharacters: sum(inf, 'ttsCharacters'),
      inferenceCostUsd, recordingMinutes: agentSessionMinutes, observabilityEvents: agentSessionMinutes * int(95, 105),
      errorLogs: Math.round(jit(500 * d.scale, 0.4) * (spike ? 3 : 1)), warningLogs: Math.round(jit(3500 * d.scale, 0.3) * (spike ? 1.6 : 1)),
      costUsd: round2(agentSessionMinutes * 0.015 + inferenceCostUsd + inboundMinutes * 0.004 + outboundMinutes * 0.003 + egressMinutes * 0.006),
    };
  });

  // ---------------------------------------------------------------- telephony setup: trunks, dispatch rules, numbers
  const last30 = (trunk, k) => callsDaily.filter((x) => x.trunk === trunk && x.t > daysAgo(30)).reduce((s, x) => s + x[k], 0);
  const TRUNKS = [
    { name: 'Support line', direction: 'Inbound', provider: 'Twilio', numbers: 4, numberList: '+14155550140, +14155550141, +14155550142, +14155550143', allowedAddresses: '54.172.60.0/30, 54.244.51.0/30', sipAddress: '', transport: 'TLS', mediaEncryption: 'allow', noiseCancellation: 1, authenticated: 0 },
    { name: 'After-hours overflow', direction: 'Inbound', provider: 'Telnyx', numbers: 1, numberList: '+14155550150', allowedAddresses: '192.76.120.10/32', sipAddress: '', transport: 'UDP', mediaEncryption: 'disable', noiseCancellation: 0, authenticated: 0 },
    { name: 'EU support', direction: 'Inbound', provider: 'Vonage', numbers: 2, numberList: '+442079460321, +442079460322', allowedAddresses: '216.147.0.0/18', sipAddress: '', transport: 'UDP', mediaEncryption: 'allow', noiseCancellation: 1, authenticated: 0 },
    { name: 'Sales dialer', direction: 'Outbound', provider: 'Twilio', numbers: 2, numberList: '+16465550170, +16465550172', allowedAddresses: '', sipAddress: 'acme-sales.pstn.twilio.com', transport: 'TLS', mediaEncryption: 'require', noiseCancellation: 0, authenticated: 1 },
    { name: 'Sales overflow', direction: 'Outbound', provider: 'Telnyx', numbers: 1, numberList: '+16465550171', allowedAddresses: '', sipAddress: 'sip.telnyx.com', transport: 'UDP', mediaEncryption: 'allow', noiseCancellation: 0, authenticated: 1 },
  ];
  const trunks = TRUNKS.map((x) => ({
    trunkId: trunkIds[x.name], ...x, createdAt: isoTime(Date.parse('2026-04-01') + int(0, 140) * DAY),
    callsLast30Days: last30(x.name, 'calls'), failedCallsLast30Days: last30(x.name, 'failedCalls'), minutesLast30Days: last30(x.name, 'minutes'),
  }));
  const ruleCalls = (rule) => ROUTES.filter((r) => r.rule === rule).reduce((s, r) => s + last30(r.trunk, 'calls'), 0);
  const dispatchRules = [
    { name: 'Support US', ruleType: 'Individual', inboundRouting: 'Support line, After-hours overflow', destinationRoom: 'call-support-', agents: 'Ava, Milo', pin: 0 },
    { name: 'Support EU', ruleType: 'Individual', inboundRouting: 'EU support', destinationRoom: 'call-eu-', agents: 'June', pin: 0 },
    { name: 'Front desk', ruleType: 'Individual', inboundRouting: 'LiveKit phone numbers', destinationRoom: 'call-desk-', agents: 'Iris, Otto, Lena', pin: 0 },
    { name: 'Sales callbacks', ruleType: 'Callee', inboundRouting: '+16465550170', destinationRoom: 'callback-', agents: 'Rex', pin: 0 },
    { name: 'Team standup bridge', ruleType: 'Direct', inboundRouting: '+18335550123', destinationRoom: 'standup-bridge', agents: '', pin: 1 },
  ].map((x) => ({ ruleId: id('SDR_'), ...x, createdAt: isoTime(Date.parse('2026-04-10') + int(0, 120) * DAY), updatedAt: isoTime(end - int(1, 59) * DAY), callsLast30Days: ruleCalls(x.name) || int(20, 60) }));
  const deskCalls = last30('LiveKit phone numbers', 'calls');
  const deskMinutes = last30('LiveKit phone numbers', 'minutes');
  const NUMBERS = [
    ['+16285550142', 'San Francisco, CA', 'local', 'Active', 0.34], ['+15125550118', 'Austin, TX', 'local', 'Active', 0.22], ['+16465550190', 'New York, NY', 'local', 'Active', 0.2],
    ['+13125550177', 'Chicago, IL', 'local', 'Active', 0.14], ['+12065550163', 'Seattle, WA', 'local', 'Pending', 0], ['+13035550101', 'Denver, CO', 'local', 'Offline', 0],
    ['+18335550123', 'United States', 'toll-free', 'Active', 0.1], ['+18885550144', 'United States', 'toll-free', 'Released', 0],
  ];
  const phoneNumbers = NUMBERS.map(([number, location, type, status, share], i) => ({
    number, location, type, status, dispatchRule: status === 'Active' ? (number === '+18335550123' ? 'Team standup bridge' : 'Front desk') : '',
    agent: status === 'Active' && number !== '+18335550123' ? 'Iris, Otto, Lena' : '',
    purchasedAt: isoTime(status === 'Pending' ? end + 10 * 3600_000 : Date.parse('2026-05-01') + i * 9 * DAY), releasedAt: status === 'Released' ? isoTime(Date.parse('2026-09-12T18:00:00Z')) : '',
    monthlyCostUsd: status === 'Released' ? 0 : i === 0 ? 0 : type === 'toll-free' ? 2 : 1,
    callsLast30Days: Math.round(deskCalls * share), minutesLast30Days: Math.round(deskMinutes * share),
  }));

  // ---------------------------------------------------------------- issues: recurring errors, last 7 days
  const ISSUES = [
    ['openai.APITimeoutError: Request timed out', 'error', 'agent', 'plugin', 'Ava', 'livekit.plugins.openai', 'livekit/plugins/openai/llm.py:212', 420, 180, LLM_TIMEOUTS, 'falling'],
    ["tool call 'lookup_order' failed: HTTP 504 from orders API", 'error', 'agent', 'app', 'Milo', 'acme.tools', 'agent/tools.py:88 lookup_order', 310, 140, daysAgo(40), 'steady'],
    ["KeyError: 'customer_id'", 'error', 'agent', 'app', 'Milo', 'acme.agent', 'agent/greeting.py:41 greet', 1200, 390, BAD_DEPLOY, 'falling'],
    ['TTS stream interrupted: websocket closed (1006)', 'warning', 'agent', 'plugin', 'Rex', 'livekit.plugins.cartesia', 'livekit/plugins/cartesia/tts.py:301', 260, 120, daysAgo(50), 'steady'],
    ['STT connection reset, reconnecting (attempt {n})', 'warning', 'agent', 'plugin', 'June', 'livekit.plugins.deepgram', 'livekit/plugins/deepgram/stt.py:455', 540, 230, daysAgo(55), 'steady'],
    ['Failed to transfer call: SIP 486 Busy Here', 'error', 'platform', 'SDK', 'Ava', 'livekit.sip', 'livekit/agents/sip.py:77 transfer', 45, 40, daysAgo(30), 'steady'],
    ['No dispatch rule matched for call to {number}', 'warning', 'platform', '', '', 'livekit.sip', '', 60, 60, daysAgo(20), 'steady'],
    ['SIP trunk returned 503 Service Unavailable', 'error', 'platform', '', 'Ava', 'livekit.sip', '', 180, 180, OUTAGE, 'falling'],
    ['process memory usage is high ({mb} MB)', 'warning', 'agent', 'SDK', 'Otto', 'livekit.agents', 'livekit/agents/worker.py:610', 95, 30, daysAgo(4), 'rising'],
    ["Function tool 'book_appointment' raised ValidationError", 'error', 'agent', 'app', 'Iris', 'acme.tools', 'agent/tools.py:142 book_appointment', 75, 70, daysAgo(3), 'new'],
    ['Rate limited by inference gateway (429), retrying', 'warning', 'agent', 'plugin', 'Nova', 'livekit.plugins.openai', 'livekit/plugins/openai/llm.py:198', 130, 85, daysAgo(12), 'rising'],
    ['Participant {identity} failed to connect: ICE timeout', 'warning', 'client', '', '', 'livekit.rtc', '', 70, 64, daysAgo(45), 'steady'],
    ['Egress failed: S3 upload AccessDenied', 'error', 'platform', '', '', 'livekit.egress', '', 25, 25, daysAgo(6), 'new'],
    ['Room closed before agent joined (dispatch timeout)', 'error', 'platform', 'SDK', 'Lena', 'livekit.agents', 'livekit/agents/dispatch.py:120', 38, 38, daysAgo(25), 'steady'],
  ];
  const issues = ISSUES.map(([message, level, source, layer, agent, logger, codeSite, events, sessionsN, first, trend], i) => ({
    issueId: `iss_${String(i + 1).padStart(2, '0')}`, message, level, source, layer, agent, agentType: agents.find((a) => a.name === agent)?.type ?? '', logger, codeSite,
    events: Math.round(jit(events, 0.1)), sessions: Math.round(jit(sessionsN, 0.1)),
    firstSeen: isoTime(Date.parse(`${first}T10:00:00Z`) + int(0, 300) * 60_000),
    lastSeen: isoTime(trend === 'falling' && first !== LLM_TIMEOUTS ? Date.parse(`${first === BAD_DEPLOY ? ROLLBACK : daysAgo(8)}T09:00:00Z`) : end + int(8, 16) * 3600_000), trend,
  }));

  // ---------------------------------------------------------------- billing: month x line item, Scale plan
  const month = (n) => { const x = new Date(end); x.setUTCMonth(x.getUTCMonth() - n, 1); return x.toISOString().slice(0, 7); };
  const ITEMS = [
    ['Scale plan', 'Plan', 1, 'month', 0, 500, true],
    ['Agent session minutes', 'Agents', 93600, 'minutes', 50000, 0.01],
    ['Agent session recordings', 'Observability', 93600, 'minutes', 50000, 0.005],
    ['Agent observability events', 'Observability', 9.36e6, 'entries', 5e6, 0.00003],
    ['WebRTC participant minutes', 'Participants', 68300, 'minutes', 1.5e6, 0.0004],
    ['Downstream data transfer', 'Media', 190, 'GB', 3000, 0.1],
    ['Third-party SIP minutes', 'Telephony', 78600, 'minutes', 50000, 0.003],
    ['US local inbound minutes', 'Telephony', 14260, 'minutes', 1000, 0.01],
    ['US toll-free inbound minutes', 'Telephony', 750, 'minutes', 0, 0.02],
    ['US local phone numbers', 'Telephony', 6, 'numbers', 1, 1, true],
    ['US toll-free phone numbers', 'Telephony', 1, 'numbers', 0, 2, true],
    ['Voice isolation minutes', 'Media', 30000, 'minutes', 10000, 0.0012],
    ['Transcode minutes (audio)', 'Recording & export', 5560, 'minutes', 8000, 0.004],
    ['Transcode minutes (video)', 'Recording & export', 1440, 'minutes', 0, 0.015],
    ['Track egress minutes', 'Recording & export', 1390, 'minutes', 8000, 0.001],
    ['Inference: speech-to-text', 'Inference', 354, 'USD', 0, 1],
    ['Inference: LLM', 'Inference', 94, 'USD', 0, 1],
    ['Inference: text-to-speech', 'Inference', 1900, 'USD', 0, 1],
    ['Inference: realtime', 'Inference', 683, 'USD', 0, 1],
    ['Inference credits', 'Credits', -50, 'USD', 0, 1, true],
  ];
  const billing = [];
  for (const [n, factor, status] of [[2, 0.85, 'paid'], [1, 1, 'paid'], [0, Number(today.slice(8)) / 30, 'open']]) {
    for (const [item, category, q, unit, included, price, fixed] of ITEMS) {
      const quantity = fixed ? q : Math.round(q * factor * jit(1, 0.04) * 100) / 100;
      const billable = Math.max(0, quantity - included);
      billing.push({ month: month(n), item, category, quantity, unit, included, billable: category === 'Credits' ? quantity : billable, unitPriceUsd: price, costUsd: round2((category === 'Credits' ? quantity : billable) * price), status });
    }
  }

  // ---------------------------------------------------------------- limits and access
  const QUOTAS = [
    ['Concurrent participants', 'Connections', 5000, 48, 'concurrent'], ['Concurrent agent sessions', 'Agents', 50, 24, 'concurrent'], ['Agents deployed on LiveKit Cloud', 'Agents', 10, 9, 'total'],
    ['Concurrent SIP calls', 'Telephony', 200, 22, 'concurrent'], ['Concurrent Egress requests', 'Egress & ingress', 500, 9, 'concurrent'], ['Concurrent Ingress', 'Egress & ingress', 500, 2, 'concurrent'],
    ['API requests per minute', 'API', 1000, 310, 'per minute'], ['Concurrent STT', 'Inference', 50, 21, 'concurrent'], ['Concurrent TTS', 'Inference', 50, 24, 'concurrent'],
    ['LLM requests per minute', 'Inference', 1000, 110, 'per minute'], ['LLM tokens per minute', 'Inference', 1e6, 110000, 'per minute'], ['Local phone numbers', 'Telephony', 10, 6, 'total'],
    ['Toll-free phone numbers', 'Telephony', 5, 1, 'total'], ['Voice clones', 'Inference', 50, 3, 'total'],
  ];
  const quotas = QUOTAS.map(([name, category, limit, peak, unit]) => {
    const usagePercent = round1((peak / limit) * 100);
    return { name, category, limit, peak, unit, usagePercent, status: usagePercent >= 100 ? 'At limit' : usagePercent >= 80 ? 'Near limit' : 'OK' };
  });
  const access = [
    ['member', 'Jordan Lee', 'jordan@acme.example', 'Admin'], ['member', 'Priya Raman', 'priya@acme.example', 'Admin'], ['member', 'Sam Ortiz', 'sam@acme.example', 'Write'],
    ['member', 'Mei Chen', 'mei@acme.example', 'Write'], ['member', 'Alex Kim', 'alex@acme.example', 'Read'], ['member', 'dana@acme.example', 'dana@acme.example', 'Invited'],
    ['API key', 'Production server', '', '', 'Jordan Lee'], ['API key', 'Staging', '', '', 'Sam Ortiz'], ['API key', 'CI deploys', '', '', 'Priya Raman'], ['API key', 'Analytics export', '', '', 'Mei Chen'],
    ['webhook', 'Call events', '', '', '', 'https://api.acme.example/livekit/webhook'], ['webhook', 'Recording ready', '', '', '', 'https://hooks.acme.example/recordings'],
  ].map(([kind, name, email, role, owner = '', url = '']) => ({ kind, name, email, role, apiKey: kind === 'member' ? '' : id('API', 12), owner, url, createdAt: isoTime(Date.parse('2026-03-01') + int(0, 200) * DAY) }));

  // ---------------------------------------------------------------- voices: the library, the project's clones, who speaks with what
  const VOICE = { Ava: 'Acme Support (warm)', Milo: 'Acme Support (warm)', June: 'Fiona', Rex: 'Calvin', Nova: 'Elliot', Ezra: 'Gabe', Iris: 'Front Desk (Iris)', Otto: 'Uma', Lena: 'Willa' };
  for (const a of agents) a.voice = VOICE[a.name] ?? '';
  const ttsLast30 = (names) => activity.filter((x) => names.includes(x.agent) && x.t > daysAgo(30)).reduce((s, x) => s + x.ttsCharacters, 0);
  const usersOfVoice = (name) => agents.filter((a) => a.voice === name).map((a) => a.name);
  const LIBRARY = {
    Cartesia: [['Avery', 'feminine'], ['Brooke', 'feminine'], ['Calvin', 'masculine'], ['Daria', 'feminine'], ['Elliot', 'masculine'], ['Fiona', 'feminine'], ['Gabe', 'masculine'], ['Hana', 'feminine'], ['Isaac', 'masculine'], ['Jolene', 'feminine'], ['Kiran', 'neutral'], ['Lucia', 'feminine']],
    ElevenLabs: [['Maya', 'feminine'], ['Noah', 'masculine'], ['Olive', 'feminine'], ['Pierce', 'masculine'], ['Quinn', 'neutral'], ['Rosa', 'feminine'], ['Sven', 'masculine'], ['Tess', 'feminine']],
    Inworld: [['Uma', 'feminine'], ['Vince', 'masculine'], ['Willa', 'feminine'], ['Xavi', 'masculine'], ['Yara', 'feminine'], ['Zane', 'masculine']],
    Rime: [['Ada', 'feminine'], ['Bram', 'masculine'], ['Cleo', 'feminine'], ['Dex', 'masculine'], ['Eden', 'neutral']],
    Deepgram: [['Asteria', 'feminine'], ['Orion', 'masculine'], ['Luna', 'feminine'], ['Perseus', 'masculine'], ['Stella', 'feminine']],
  };
  const VOICE_MODELS = { Cartesia: 'cartesia/sonic-3, cartesia/sonic-2', ElevenLabs: 'elevenlabs/eleven_flash_v2_5, elevenlabs/eleven_turbo_v2_5', Inworld: 'inworld/inworld-tts-2', Rime: 'rime/arcana, rime/mist', Deepgram: 'deepgram/aura-2' };
  const voices = Object.entries(LIBRARY).flatMap(([provider, list]) => list.map(([name, gender]) => {
    const language = name === 'Fiona' ? 'en, de, fr' : weighted({ en: 70, es: 10, fr: 5, de: 5, pt: 4, ja: 3, hi: 3 });
    return {
      voiceId: id(`${provider.slice(0, 2).toLowerCase()}_`, 10), name, provider, language, accent: language === 'en' ? weighted({ American: 60, British: 20, Australian: 10, Indian: 10 }) : '',
      gender, models: VOICE_MODELS[provider], usedBy: usersOfVoice(name).join(', '), inUse: usersOfVoice(name).length ? 1 : 0, ttsCharactersLast30Days: ttsLast30(usersOfVoice(name)),
    };
  }));
  const CLONES = [
    ['Acme Support (warm)', 'Pro', 'en', 'Available', 'Cartesia, Inworld', 'cartesia/sonic-3', 5400, '2026-06-12'],
    ['Front Desk (Iris)', 'Instant', 'en', 'Available', 'Inworld', 'inworld/inworld-tts-2', 22, '2026-07-30'],
    ['Soporte Acme (es)', 'Pro', 'es', 'Partial', 'Cartesia', 'cartesia/sonic-3', 3900, '2026-09-18'],
    ['Founder intro', 'Instant', 'en', 'Processing', 'Cartesia', 'cartesia/sonic-3', 18, today],
  ];
  const customVoices = CLONES.map(([name, tier, language, status, providers, defaultModel, sampleSeconds, created]) => ({
    voiceId: id('vc_', 12), name, tier, language, status, providers, defaultModel, sampleSeconds,
    createdAt: isoTime(Date.parse(`${created}T15:00:00Z`) + int(0, 120) * 60_000), usedBy: usersOfVoice(name).join(', '), inUse: usersOfVoice(name).length ? 1 : 0, ttsCharactersLast30Days: ttsLast30(usersOfVoice(name)),
  }));

  return { agents, activity, latency, outcomes, sessions, calls, callsDaily, trunks, dispatchRules, phoneNumbers, usage, connections, egress, ingress, inference, issues, deployments, billing, quotas, access, voices, customVoices };
}
