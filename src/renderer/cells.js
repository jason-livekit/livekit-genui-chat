/*
 * Cell formats: how one plain value from the model reads on the Cloud dashboard.
 *
 * Pure JS (no React, no vendored TypeScript) so the tests can run it under node. Each format
 * becomes a plan, `{ kind, ... }`, and the renderer (dashboard.jsx) draws the plan with the
 * Cloud's own parts: SessionStatus, TimestampWithDetailPopup, SipStatusBadge, ValueDecorator…
 * Shared by table columns, detail fields and anything else that shows one value.
 *
 * The status maps follow the Cloud's status-normalizers.tsx, one per domain. They're copied
 * rather than vendored because that file pulls in Next.js routing.
 */
import parsePhoneNumber from 'libphonenumber-js';

// Formats a column or field can ask for. Number formats name a CHART_UNITS key.
export const NUMBER_FORMATS = { number: 'count', percent: 'percent', bytes: 'bytes', ms: 'ms', seconds: 'seconds', bps: 'bps', fps: 'fps' };
export const CELL_FORMATS = [
  'text', ...Object.keys(NUMBER_FORMATS), 'time', 'ago', 'duration', 'phone', 'code',
  'status', 'direction', 'kind', 'level', 'sipCode', 'tags', 'features', 'meter',
];
export const STATUS_DOMAINS = ['generic', 'call', 'session', 'egress', 'ingress', 'agent', 'worker', 'number', 'run', 'eval'];
export const KIND_DOMAINS = ['participant', 'egress', 'model', 'level'];

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
const title = (s) => String(s).replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());
const lower = (s) => String(s ?? '').trim().toLowerCase();

// ---------------------------------------------------------------- status
// Cloud states: preparing | active | inactive | success | warning | failed | undefined (label only)
const CALL = { active: ['active', 'Active'], failed: ['failed', 'Failed'], connecting: ['preparing', 'Connecting'], completed: ['inactive', 'Completed'] };
const SESSION = { active: ['active', 'Active'], archived: ['inactive', 'Archived'], closed: ['inactive', 'Closed'] };
const EGRESS = {
  active: ['active', 'Active'], starting: ['preparing', 'Starting'], ending: ['preparing', 'Ending'], complete: ['inactive', 'Complete'],
  failed: ['failed', 'Failed'], aborted: ['failed', 'Aborted'], limit_reached: ['failed', 'Limit Reached'], 'limit reached': ['failed', 'Limit Reached'],
};
const INGRESS = { publishing: ['active', 'Publishing'], buffering: ['active', 'Buffering'], complete: ['inactive', 'Complete'], inactive: ['inactive', 'Inactive'], error: ['failed', 'Error'] };
const AGENT = {
  'setting up': ['preparing', 'The agent is preparing to start.'], building: ['preparing', 'The agent is preparing to start.'],
  pending: ['preparing', 'The agent is preparing to start.'], updating: ['preparing', 'The agent is preparing to start.'],
  waking: ['preparing', 'The agent is preparing to start.'], scheduling: ['preparing', 'The agent is preparing to start.'],
  deploying: ['preparing', 'The agent deployment is currently in progress.'],
  deleting: ['inactive', 'The agent deployment is being deleted.'],
  sleeping: ['inactive', 'The agent has shut down due to inactivity. It will start again when a new session begins.'],
  running: ['active', 'The agent is currently running and serving sessions.'],
  deleted: ['warning', 'The agent deployment has been deleted.'],
  error: ['failed', 'The agent has encountered an error.'], failed: ['failed', 'The agent has encountered an error.'],
  crashloop: ['failed', 'The agent has encountered an error.'], 'server error': ['failed', 'The agent has encountered an error.'],
  disabled: ['failed', 'The agent has been in an error state for an extended period and has been automatically disabled.'],
};
const WORKER = {
  ready: ['active', 'Ready'], success: ['active', 'Ready'], available: ['active', 'Ready'], full: ['warning', 'Full'],
  draining: ['inactive', 'Draining'], destroying: ['inactive', 'Draining'], deploying: ['preparing', 'Starting up'], 'starting up': ['preparing', 'Starting up'],
};
const NUMBER = { active: ['active', 'Active'], pending: ['preparing', 'Pending'], released: ['inactive', 'Released'], offline: ['inactive', 'Offline'] };
const RUN = { generating: ['preparing', 'Generating'], pending: ['preparing', 'Pending'], running: ['active', 'Running'], completed: ['inactive', 'Completed'], failed: ['failed', 'Failed'], cancelled: ['inactive', 'Cancelled'] };
const EVAL = { pass: ['success', 'Pass'], passed: ['success', 'Passed'], fail: ['failed', 'Fail'], failed: ['failed', 'Failed'], maybe: ['warning', 'Maybe'] };
// Anything else: the common words, so a model's own status strings still get a sensible dot.
const GENERIC = [
  [/^(active|running|live|online|connected|ready|healthy|up|serving|in progress|ongoing|publishing|open)$/, 'active'],
  [/^(success|succeeded|pass|passed|ok|resolved)$/, 'success'],
  [/^(completed?|done|closed|ended|finished|inactive|offline|archived|released|idle|stopped|sleeping|cancell?ed|draining)$/, 'inactive'],
  [/^(pending|queued|starting|connecting|deploying|building|preparing|scheduled|waiting|ringing|dialing|initializing|setting up|updating)$/, 'preparing'],
  [/^(warning|degraded|full|slow|partial|at risk|throttled|maybe)$/, 'warning'],
  [/^(failed|failure|error|errored|aborted|crash(ed|loop)?|timeout|timed out|rejected|busy|declined|unavailable|down|limit reached|disabled|dropped)$/, 'failed'],
];

/** A raw status string, read the way the Cloud reads it for that domain: { status, label, tooltip? } */
export function normalizeStatus(value, domain = 'generic') {
  if (isEmpty(value)) return { status: undefined, label: '' };
  const raw = String(value).trim();
  let code = lower(raw);
  const pick = (map, key = code) => (map[key] ? { status: map[key][0], label: map[key][1] } : null);
  let out = null;
  switch (domain) {
    case 'call': out = pick(CALL); break;
    case 'session': out = pick(SESSION, code.replace(/^session[_ ]?/, '')); break;
    case 'egress': out = pick(EGRESS, code.replace(/^egress[_ ]/, '')); break;
    case 'ingress': out = pick(INGRESS, code.replace(/^endpoint[_ ]/, '')); break;
    case 'agent': {
      const a = AGENT[code];
      if (a) out = { status: a[0], label: title(code), tooltip: a[1] };
      break;
    }
    case 'worker': out = pick(WORKER); break;
    case 'number': out = pick(NUMBER, code.replace(/^phone_number_status_/, '')); break;
    case 'run': out = pick(RUN); break;
    case 'eval': out = pick(EVAL); break;
    default: break;
  }
  if (out) return out;
  code = code.replace(/[_-]+/g, ' ');
  const hit = GENERIC.find(([re]) => re.test(code));
  return { status: hit ? hit[1] : undefined, label: /[A-Z]/.test(raw) && !/^[A-Z_]+$/.test(raw) ? raw : title(code) };
}

// SessionStatus → Bytes StatusIndicator and Badge, as the Cloud maps them.
export const STATUS_TO_INDICATOR = { preparing: 'pending', active: 'success', success: 'success', inactive: 'muted', warning: 'warning', failed: 'critical' };
export const STATUS_TO_BADGE = { preparing: 'muted', active: 'success', success: 'success', inactive: 'muted', warning: 'warning', failed: 'error' };

// ---------------------------------------------------------------- times and durations
/** ISO string, Date or epoch ms → epoch ms (or null). Bare dates are read as UTC midnight. */
export function toMs(v) {
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    if (/^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v);
    const ms = Date.parse(v);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

/** The Cloud's clock reading of a duration: 4:12, 1:02:03 (hours accumulate, never wrap to days). */
export function durationClock(ms) {
  const sign = ms < 0 ? '-' : '';
  const m = Math.abs(ms);
  const h = Math.floor(m / 3_600_000), min = Math.floor(m / 60_000) % 60, s = Math.floor(m / 1000) % 60;
  const pad = (x) => String(x).padStart(2, '0');
  return h > 0 ? `${sign}${h}:${pad(min)}:${pad(s)}` : `${sign}${min}:${pad(s)}`;
}

/** Every unit spelled out down to seconds: 2d 3h 40m 7s, 40m 7s, 616ms. */
export function durationSpelled(ms) {
  const sign = ms < 0 ? '-' : '';
  const m = Math.abs(ms);
  if (m < 1000) return `${sign}${Math.round(m)}ms`;
  const d = Math.floor(m / 86_400_000), h = Math.floor(m / 3_600_000) % 24, min = Math.floor(m / 60_000) % 60, s = Math.floor(m / 1000) % 60;
  const parts = [];
  if (d > 0) parts.push(`${d}d`);
  if (parts.length || h > 0) parts.push(`${h}h`);
  if (parts.length || min > 0) parts.push(`${min}m`);
  parts.push(`${s}s`);
  return sign + parts.join(' ');
}

/** A short age, the way the Cloud's issue rows read: just now, 5m ago, 3h ago, 2d ago (or "in 4h" ahead). */
export function shortAge(ms, now = Date.now()) {
  const d = now - ms;
  const a = Math.abs(d);
  if (a < 60_000) return 'just now';
  const n = a < 3_600_000 ? `${Math.floor(a / 60_000)}m` : a < 86_400_000 ? `${Math.floor(a / 3_600_000)}h` : `${Math.floor(a / 86_400_000)}d`;
  return d >= 0 ? `${n} ago` : `in ${n}`;
}

// ---------------------------------------------------------------- telephony
/** E.164 → the international reading (+1 415 555 0123); anything unparseable comes back as given. */
export function formatPhone(v) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  try {
    const p = parsePhoneNumber(s.startsWith('+') ? s : `+${s.replace(/^00/, '')}`);
    return p ? p.formatInternational() : s;
  } catch {
    return s;
  }
}

/** inbound | outbound | null, from the words a model or the backend might use. */
export function callDirection(v) {
  const s = lower(v);
  if (/^(in|inbound|incoming)$/.test(s)) return 'inbound';
  if (/^(out|outbound|outgoing)$/.test(s)) return 'outbound';
  return null;
}

const SIP_REASONS = {
  100: 'Trying', 180: 'Ringing', 183: 'Session Progress', 200: 'OK', 202: 'Accepted', 301: 'Moved Permanently', 302: 'Moved Temporarily',
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 407: 'Proxy Authentication Required', 408: 'Request Timeout',
  480: 'Temporarily Unavailable', 481: 'Call/Transaction Does Not Exist', 484: 'Address Incomplete', 486: 'Busy Here', 487: 'Request Terminated',
  488: 'Not Acceptable Here', 500: 'Server Internal Error', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Server Time-out',
  600: 'Busy Everywhere', 603: 'Decline', 604: 'Does Not Exist Anywhere',
};
/** "486 Busy Here" (what SipStatusBadge reads) from 486, "486" or "486 Busy Here". */
export function sipStatus(v) {
  const s = String(v ?? '').trim();
  const m = /^(\d{3})\b\s*(.*)$/.exec(s);
  if (!m) return s;
  return `${m[1]} ${m[2] || SIP_REASONS[m[1]] || ''}`.trim();
}

// ---------------------------------------------------------------- categories (ValueDecorator)
// Colours are DECORATOR_COLOR keys (tokens.js). Labels and tooltips follow the Cloud decorators.
const PARTICIPANT = {
  standard: ['accent', 'Standard', 'A regular WebRTC participant'], agent: ['accent2', 'Agent', 'A participant representing an agent'],
  ingress: ['success', 'Ingress', 'A participant representing an ingress connection'], egress: ['success', 'Egress', 'A participant representing an egress connection'],
  sip: ['moderate', 'SIP', 'A participant connected via SIP'], connector: ['moderate', 'Connector', 'A participant connected via a custom connector'],
  bridge: ['muted', 'Bridge', 'A participant representing a bridge connection'],
};
const EGRESS_TYPE = {
  participant: ['chart1', 'Participant', "Records or streams a single participant's tracks"],
  roomcomposite: ['chart2', 'Room Composite', "Records or streams a room's composited layout of all participants"],
  track: ['chart3', 'Track', 'Records or streams a single track without transcoding'],
  trackcomposite: ['chart4', 'Track Composite', 'Records or streams a synchronized audio and video track pair'],
  web: ['chart5', 'Web', 'Records or streams an arbitrary web page'],
  egress: ['chart6', 'Egress', 'Records or streams via the unified egress request'],
  replay: ['chart7', 'Replay', 'Exports a replay of a previously recorded session'],
};
const MODEL = {
  llm: ['llm', 'LLM', 'Large language model'], stt: ['stt', 'STT', 'Speech-to-text'], tts: ['tts', 'TTS', 'Text-to-speech'],
  td: ['muted', 'TD', 'Turn detection'], int: ['muted', 'INT', 'Adaptive interruption handling'], eot: ['muted', 'EOT', 'End-of-turn'],
};
const LEVEL = {
  trace: ['muted', 'Trace'], debug: ['muted', 'Debug'], info: ['accent', 'Info'], notice: ['success', 'Notice'],
  warn: ['moderate', 'Warn'], warning: ['moderate', 'Warn'], error: ['serious', 'Error'], fatal: ['serious', 'Fatal'], critical: ['serious', 'Fatal'],
};

/** A category value as the Cloud's coloured-bar label: { color, label, tooltip?, pulse? } */
export function kindOf(value, domain) {
  const s = lower(value);
  let hit = null;
  if (domain === 'participant') hit = PARTICIPANT[s];
  else if (domain === 'egress') hit = EGRESS_TYPE[s.replace(/[^a-z]/g, '')];
  else if (domain === 'model') hit = MODEL[s];
  else if (domain === 'level') {
    hit = LEVEL[s];
    if (hit) return { color: hit[0], label: hit[1], pulse: s === 'fatal' || s === 'critical' };
  }
  if (hit) return { color: hit[0], label: hit[1], tooltip: hit[2] };
  return { color: 'muted', label: isEmpty(value) ? '' : String(value) };
}

// ---------------------------------------------------------------- the plan
const FEATURES = { agents: 'Agents', agent: 'Agents', sip: 'SIP', telephony: 'SIP', egress: 'Egress', ingress: 'Ingress' };
const list = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [v]).map((x) => String(x).trim()).filter(Boolean);
const num = (v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null);

/**
 * One value under a format → a plan the renderer draws.
 *   spec: { format, domain, unit } — unit "ms" makes a duration's value milliseconds (default seconds)
 */
export function cellPlan(value, spec = {}) {
  const format = CELL_FORMATS.includes(spec.format) ? spec.format : 'text';
  if (isEmpty(value) && format !== 'meter') return { kind: 'empty' };
  if (NUMBER_FORMATS[format]) {
    const n = num(value);
    return n == null ? { kind: 'text', text: String(value) } : { kind: 'number', value: n, unit: NUMBER_FORMATS[format] };
  }
  switch (format) {
    case 'time':
    case 'ago': {
      const ms = toMs(value);
      return ms == null ? { kind: 'text', text: String(value) } : { kind: format, ms };
    }
    case 'duration': {
      const n = num(value);
      if (n == null) return { kind: 'text', text: String(value) };
      const ms = spec.unit === 'ms' ? n : n * 1000;
      return { kind: 'duration', ms, text: durationClock(ms), title: durationSpelled(ms) };
    }
    case 'phone': return { kind: 'mono', text: formatPhone(value), title: String(value) };
    case 'code': return { kind: 'code', text: String(value) };
    case 'status': return { kind: 'status', ...normalizeStatus(value, STATUS_DOMAINS.includes(spec.domain) ? spec.domain : 'generic') };
    case 'direction': return { kind: 'direction', direction: callDirection(value), text: callDirection(value) ? title(callDirection(value)) : String(value) };
    case 'kind':
    case 'level': return { kind: 'decorator', ...kindOf(value, format === 'level' ? 'level' : spec.domain) };
    case 'sipCode': return { kind: 'sipCode', text: sipStatus(value) };
    case 'tags': return { kind: 'tags', tags: list(value) };
    case 'features': return { kind: 'features', features: list(value).map((f) => FEATURES[lower(f)] ?? f) };
    case 'meter': {
      const n = num(value);
      return n == null ? { kind: 'empty' } : { kind: 'meter', ratio: n > 1 ? n / 100 : n };
    }
    default: return { kind: 'text', text: typeof value === 'object' ? JSON.stringify(value) : String(value) };
  }
}

/** Number-like plans read best right-aligned in a table column. */
export const RIGHT_ALIGNED = new Set(['number', 'duration']);

/** A loose delta from a model ("+12%", "−8%", 0.12, { change, worseWhen, caption }) → the Cloud's StatDelta, or null. */
export function toDelta(delta, tone) {
  if (delta == null || delta === '') return null;
  if (typeof delta === 'object') {
    const change = num(delta.change);
    if (change == null) return null;
    const worseWhen = ['up', 'down', 'neither'].includes(delta.worseWhen) ? delta.worseWhen : 'neither';
    return { change, worseWhen, caption: delta.caption == null ? '' : String(delta.caption) };
  }
  let change = num(delta);
  let caption = '';
  if (change == null) {
    const m = /^\s*([+\-−–]?)\s*(\d+(?:\.\d+)?)\s*(%?)\s*(.*)$/.exec(String(delta));
    if (!m) return { change: null, worseWhen: 'neither', caption: String(delta) }; // words only: shown as a caption
    change = Number(m[2]) / (m[3] ? 100 : 1) * (/[-−–]/.test(m[1]) ? -1 : 1);
    caption = m[4];
  }
  // The old composite's tones: success = this move is good, moderate/serious = this move is bad.
  const t = tone ?? 'success';
  const worseWhen = t === 'fg3' ? 'neither' : (t === 'success') === (change >= 0) ? 'down' : 'up';
  return { change, worseWhen, caption };
}
