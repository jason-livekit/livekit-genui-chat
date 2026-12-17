/*
 * What the made-up project's data means (project.js makes it). For each table:
 *   describe  one line a person (or Jev) can match a request against
 *   grain     daily (one row per day per something) · event (one row per call, session…)
 *             · entity (one row per agent, trunk…) · sample (sampled turns) · monthly
 *   time      the field that dates a row, for "last 7 days" style windows
 *   list      columns to show when someone asks for a list of rows
 *   noun      what one row is, for counting rows ("calls", "trunks")
 *   subjects  which field names one particular agent, trunk or model, for lines about just one
 * and for each field: 'label | unit | how it adds up | how a table cell shows it | bad'
 *   adds up:  sum · avg · max · latest · p95 · count (count the rows) · group (split by it) · '' (neither)
 *   cell:     code · time · ago · duration (seconds) · minutes · phone · status · direction · sipCode · percent · usd · tags · kind
 *   bad:      up when a higher number is worse (failures, latency), down when lower is worse
 */
const DAILY = { grain: 'daily', time: 't' };

// The dashboard's sections, in words. A line is matched to one of these first, then to a table in it.
export const AREAS = {
  Agents: 'Agents: the deployed voice agents and agent metrics: how each agent is doing day by day (agent sessions, minutes, turns, interruptions, errors, outcomes, latency, uptime, cost), turn latency by stage, recurring errors, deploys and the models agents use',
  Sessions: 'Sessions: all room sessions (every call, web conversation and meeting), counted and listed one by one with duration, participants, agent, outcome and end reason',
  Telephony: 'Telephony: phone calls (SIP), inbound and outbound, failed calls, call minutes, SIP trunks, phone numbers and dispatch rules',
  Egress: 'Egress: recordings and exports out of rooms',
  Ingress: 'Ingress: live streams brought into rooms',
  Inference: 'Inference: LiveKit Inference models (speech-to-text, LLM, text-to-speech, realtime): requests, latency, tokens, errors, cost',
  Usage: 'Usage: project-wide totals per day: room sessions, participants, minutes by kind, data transfer, phone minutes, egress and ingress minutes, inference, estimated cost',
  Connections: 'Connections: WebRTC client connections by SDK platform, connection type and country, with connection quality and packet loss',
  Logs: 'Logs: recurring errors and warnings',
  Billing: 'Billing: invoices and line items, what the project pays for each month',
  Limits: 'Limits: quotas, and how close the project is to each',
  Settings: 'Settings: project members, API keys and webhooks',
  Voices: 'Voices: text-to-speech voices, both the voice library to pick from (by provider, language, gender) and the project\'s own custom cloned voices, and which agents speak with each',
};

export const SCHEMA = {
  agents: {
    subjects: { agent: 'name' }, noun: 'agents', area: 'Agents', grain: 'entity', describe: 'Agents deployed in the project: one row per agent, with status, region, version and the models it uses',
    list: ['name', 'type', 'status', 'region', 'version', 'lastDeployedAt', 'concurrentSessions'],
    fields: {
      id: 'agent ID||count||', name: 'agent||||', type: 'agent type||group||', channel: 'channel||group||', hosting: 'hosting||group||',
      cloudAgentId: 'cloud agent ID|||code|', status: 'status||group|status|', region: 'region||group||', version: 'version|||code|',
      lastDeployedAt: 'last deployed|||ago|', concurrentSessions: 'concurrent sessions|count|sum||', workers: 'workers|count|sum||',
      sttModel: 'STT model||group||', llmModel: 'LLM model||group||', ttsModel: 'TTS model||group||', voice: 'voice||group||', dispatchRule: 'dispatch rule||||',
      createdAt: 'created|||ago|',
    },
  },
  activity: {
    subjects: { agent: 'agent' }, area: 'Agents', ...DAILY, describe: 'Agent activity per day and per agent: sessions, minutes, turns, interruptions, errors, outcomes, response latency, uptime and cost',
    fields: {
      t: 'date||||', agent: 'agent||group||', type: 'agent type||group||', channel: 'channel||group||',
      sessions: 'agent sessions|count|sum||down', minutes: 'agent minutes|minutes|sum||down', turns: 'turns|count|sum||', interruptions: 'interruptions|count|sum||up',
      llmTokens: 'LLM tokens|tokens|sum||', ttsCharacters: 'TTS characters|characters|sum||', sttMinutes: 'STT minutes|minutes|sum||',
      errors: 'agent errors|count|sum||up', completed: 'completed sessions|count|sum||', transferred: 'transferred sessions|count|sum||', dropped: 'dropped sessions|count|sum||up', voicemail: 'voicemails|count|sum||',
      e2eP50Ms: 'response latency p50|ms|avg||up', e2eP95Ms: 'response latency p95|ms|avg||up', joinLatencyMs: 'agent join latency|ms|avg||up',
      uptimePercent: 'uptime|%|avg|percent|down', avgLoad: 'worker load|ratio|avg|percent|up', costUsd: 'agent cost|USD|sum|usd|up',
    },
  },
  latency: {
    subjects: { agent: 'agent' }, noun: 'sampled turns', area: 'Agents', grain: 'sample', time: 'day', describe: 'Sampled agent turns from the last 14 days, with the delay of each stage: speech-to-text, end of turn, LLM, text-to-speech, tools, end to end',
    fields: {
      agent: 'agent||group||', type: 'agent type||group||', day: 'date||||', at: 'time|||time|',
      stt: 'STT delay|ms|p95||up', eot: 'end-of-turn delay|ms|p95||up', llm: 'LLM time to first token|ms|p95||up', tts: 'TTS time to first byte|ms|p95||up',
      tool: 'tool call time|ms|p95||up', total: 'pipeline latency|ms|p95||up', e2e: 'response latency|ms|p95||up', interrupted: 'interrupted turns|count|sum||up',
    },
  },
  outcomes: {
    subjects: { agent: 'agent' }, area: 'Agents', grain: 'entity', describe: 'How each agent\'s sessions ended over the last 60 days: completed, transferred, dropped, voicemail',
    fields: { agent: 'agent||group||', type: 'agent type||group||', completed: 'completed sessions|count|sum||', transferred: 'transferred sessions|count|sum||', dropped: 'dropped sessions|count|sum||up', voicemail: 'voicemails|count|sum||' },
  },
  sessions: {
    subjects: { agent: 'agent' }, noun: 'sessions', area: 'Sessions', grain: 'event', time: 't', status: 'session', describe: 'Room sessions from the last 7 days, one row per session: room, duration, participants, agent, outcome, end reason, latency, tags, country',
    list: ['sessionId', 'startedAt', 'roomName', 'agent', 'status', 'durationMinutes', 'outcome', 'participants'],
    fields: {
      sessionId: 'session ID||count|code|', t: 'date||||', startedAt: 'started|||time|', endedAt: 'ended|||time|', durationMinutes: 'session duration|minutes|avg|minutes|',
      roomName: 'room||||', status: 'status||group|status|', participants: 'participants|count|avg||', agent: 'agent||group||', agentType: 'agent type||group||', channel: 'channel||group||',
      hasAgent: 'sessions with agents|count|sum||', hasTelephony: 'sessions with telephony|count|sum||', hasEgress: 'sessions with egress|count|sum||', hasIngress: 'sessions with ingress|count|sum||',
      callId: 'call ID|||code|', outcome: 'outcome||group||', endReason: 'end reason||group||', turns: 'turns|count|avg||', interruptions: 'interruptions|count|avg||up',
      e2eMedianMs: 'response latency|ms|avg||up', llmTokens: 'LLM tokens|tokens|sum||', ttsCharacters: 'TTS characters|characters|sum||',
      tags: 'tags||group|tags|', country: 'country||group||', region: 'region||group||', connectionQuality: 'connection quality||group||',
    },
  },
  calls: {
    subjects: { agent: 'agent', trunk: 'trunk' }, noun: 'calls', area: 'Telephony', grain: 'event', time: 't', status: 'call', describe: 'Phone calls (SIP) from the last 7 days, one row per call: direction, status, trunk, phone numbers, SIP response, error, duration, codec',
    list: ['callId', 'startedAt', 'direction', 'from', 'to', 'trunk', 'status', 'durationSeconds', 'sipResponse'],
    fields: {
      callId: 'call ID||count|code|', t: 'date||||', startedAt: 'started|||time|', endedAt: 'ended|||time|', durationSeconds: 'call duration|s|avg|duration|', minutes: 'call minutes|minutes|sum||',
      direction: 'direction||group|direction|', status: 'status||group|status|', answered: 'answered calls|count|sum||down', failed: 'failed calls|count|sum||up', transferred: 'transferred calls|count|sum||',
      from: 'from|||phone|', to: 'to|||phone|', trunk: 'trunk||group||', trunkId: 'trunk ID|||code|', provider: 'provider||group||', trunkType: 'trunk type||group||', numberType: 'number type||group||',
      dispatchRule: 'dispatch rule||group||', agent: 'agent||group||', agentType: 'agent type||group||', sessionId: 'session ID|||code|', roomName: 'room||||', region: 'region||group||',
      codec: 'codec||group||', transport: 'SIP transport||group||', encrypted: 'encrypted calls|count|sum||', sipResponse: 'SIP response||group|sipCode|', sipResponseText: 'SIP response text||group||',
      error: 'error||group||', disconnectReason: 'disconnect reason||group||', transferTo: 'transferred to|||phone|', transferStatus: 'transfer status||group|status|',
      pickupMs: 'pickup time|ms|p95||up', country: 'caller country||group||',
    },
  },
  callsDaily: {
    subjects: { trunk: 'trunk' }, area: 'Telephony', ...DAILY, describe: 'Phone calls per day and per SIP trunk over 60 days: calls, answered, failed, failure rate, minutes, call length, transfers, peak concurrent calls, pickup time',
    fields: {
      t: 'date||||', trunk: 'trunk||group||', trunkId: 'trunk ID||||', direction: 'direction||group|direction|', provider: 'provider||group||',
      calls: 'calls|count|sum||down', answeredCalls: 'answered calls|count|sum||down', failedCalls: 'failed calls|count|sum||up', failureRate: 'call failure rate|%|avg|percent|up',
      minutes: 'call minutes|minutes|sum||down', avgCallSeconds: 'average call length|s|avg|duration|', transferredCalls: 'transferred calls|count|sum||',
      peakConcurrentCalls: 'peak concurrent calls|count|max||', pickupP95Ms: 'pickup time p95|ms|avg||up',
    },
  },
  trunks: {
    subjects: { trunk: 'name' }, noun: 'trunks', area: 'Telephony', grain: 'entity', describe: 'SIP trunks: one row per inbound or outbound trunk, with provider, numbers, security settings and the last 30 days of calls',
    list: ['name', 'direction', 'provider', 'numbers', 'callsLast30Days', 'failedCallsLast30Days', 'createdAt'],
    fields: {
      trunkId: 'trunk ID||count|code|', name: 'trunk||||', direction: 'direction||group|direction|', provider: 'provider||group||', numbers: 'phone numbers|count|sum||',
      numberList: 'numbers||||', allowedAddresses: 'allowed addresses||||', sipAddress: 'SIP address|||code|', transport: 'transport||group||', mediaEncryption: 'media encryption||group||',
      noiseCancellation: 'trunks with noise cancellation|count|sum||', authenticated: 'authenticated trunks|count|sum||', createdAt: 'created|||ago|',
      callsLast30Days: 'calls, last 30 days|count|sum||', failedCallsLast30Days: 'failed calls, last 30 days|count|sum||up', minutesLast30Days: 'call minutes, last 30 days|minutes|sum||',
    },
  },
  dispatchRules: {
    noun: 'dispatch rules', area: 'Telephony', grain: 'entity', describe: 'SIP dispatch rules: how inbound calls are routed to rooms and agents',
    list: ['name', 'ruleType', 'inboundRouting', 'destinationRoom', 'agents', 'callsLast30Days', 'updatedAt'],
    fields: {
      ruleId: 'rule ID||count|code|', name: 'dispatch rule||||', ruleType: 'rule type||group||', inboundRouting: 'inbound routing||||', destinationRoom: 'destination room|||code|',
      agents: 'agents||||', pin: 'rules with a PIN|count|sum||', createdAt: 'created|||ago|', updatedAt: 'updated|||ago|', callsLast30Days: 'calls, last 30 days|count|sum||',
    },
  },
  phoneNumbers: {
    noun: 'phone numbers', area: 'Telephony', grain: 'entity', status: 'number', describe: 'Phone numbers bought from LiveKit: location, type, status, dispatch rule, monthly cost and recent calls',
    list: ['number', 'location', 'type', 'status', 'dispatchRule', 'callsLast30Days', 'purchasedAt'],
    fields: {
      number: 'phone number||count|phone|', location: 'location||||', type: 'number type||group||', status: 'status||group|status|', dispatchRule: 'dispatch rule||group||', agent: 'agents||||',
      purchasedAt: 'purchased|||ago|', releasedAt: 'released|||ago|', monthlyCostUsd: 'monthly cost|USD|sum|usd|', callsLast30Days: 'calls, last 30 days|count|sum||', minutesLast30Days: 'call minutes, last 30 days|minutes|sum||',
    },
  },
  usage: {
    area: 'Usage', ...DAILY, describe: 'Project-wide totals per day: room sessions, participants, minutes by kind, connection success, data transfer, phone minutes and calls, egress, ingress, inference, logs and estimated cost',
    fields: {
      t: 'date||||', roomSessions: 'room sessions|count|sum||down', sessionsWithAgents: 'sessions with agents|count|sum||', sessionsWithTelephony: 'sessions with telephony|count|sum||',
      uniqueParticipants: 'unique participants|count|sum||down', peakParticipants: 'peak participants|count|max||', avgRoomSize: 'average room size|participants|avg||', avgSessionMinutes: 'average session length|minutes|avg||',
      connectionSuccessPercent: 'connection success|%|avg|percent|down', participantMinutes: 'WebRTC participant minutes|minutes|sum||', agentSessionMinutes: 'agent session minutes|minutes|sum||',
      peakAgentSessions: 'peak concurrent agent sessions|count|max||', inboundMinutes: 'inbound call minutes|minutes|sum||', outboundMinutes: 'outbound call minutes|minutes|sum||',
      sipCalls: 'phone calls|count|sum||', failedCalls: 'failed calls|count|sum||up', peakCalls: 'peak concurrent calls|count|max||',
      downstreamGB: 'downstream data transfer|GB|sum||', upstreamGB: 'upstream data transfer|GB|sum||', egressCount: 'egresses|count|sum||', egressMinutes: 'egress minutes|minutes|sum||',
      trackEgressMinutes: 'track egress minutes|minutes|sum||', ingressCount: 'ingresses|count|sum||', ingressMinutes: 'ingress minutes|minutes|sum||',
      sttMinutes: 'STT minutes|minutes|sum||', llmTokens: 'LLM tokens|tokens|sum||', ttsCharacters: 'TTS characters|characters|sum||', inferenceCostUsd: 'inference cost|USD|sum|usd|up',
      recordingMinutes: 'recording minutes|minutes|sum||', observabilityEvents: 'observability events|count|sum||', errorLogs: 'error logs|count|sum||up', warningLogs: 'warning logs|count|sum||up',
      costUsd: 'estimated cost|USD|sum|usd|up',
    },
  },
  connections: {
    area: 'Connections', ...DAILY, describe: 'WebRTC client connections per day, split by SDK platform, connection type (UDP, TCP, TURN) and country: connections, failures, connect time, quality, packet loss',
    fields: {
      t: 'date||||', platform: 'platform||group||', connectionType: 'connection type||group||', country: 'country||group||', region: 'region||group||',
      connections: 'connections|count|sum||down', failedConnections: 'failed connections|count|sum||up', participantMinutes: 'participant minutes|minutes|sum||',
      avgConnectMs: 'time to connect|ms|avg||up', qualityScore: 'connection quality score|score|avg||down', packetLossPercent: 'packet loss|%|avg|percent|up',
    },
  },
  egress: {
    subjects: { agent: 'agent' }, noun: 'egresses', area: 'Egress', grain: 'event', time: 't', status: 'egress', describe: 'Egress jobs (recordings and exports) over 60 days, one row per job: type, status, destination, file type, duration, size, errors',
    list: ['egressId', 'startedAt', 'type', 'status', 'destination', 'durationMinutes', 'sizeMB'],
    fields: {
      egressId: 'egress ID||count|code|', t: 'date||||', startedAt: 'started|||time|', endedAt: 'ended|||time|', durationMinutes: 'egress duration|minutes|avg|minutes|',
      type: 'egress type||group|kind|', status: 'status||group|status|', source: 'source|||code|', destination: 'destination||group||', destinationUrl: 'destination URL|||code|',
      outputType: 'output type||group||', fileType: 'file type||group||', audioOnly: 'audio-only egresses|count|sum||', billable: 'billable egresses|count|sum||',
      billableMinutes: 'billable egress minutes|minutes|sum||', sizeMB: 'file size|MB|sum||', sessionId: 'session ID|||code|', agent: 'agent||group||', error: 'error||group||',
    },
  },
  ingress: {
    noun: 'ingress sessions', area: 'Ingress', grain: 'event', time: 't', status: 'ingress', describe: 'Ingress sessions (streams brought into rooms) over 60 days: input type, status, duration, transcoding, errors',
    list: ['name', 'startedAt', 'inputType', 'status', 'durationMinutes', 'roomName'],
    fields: {
      ingressId: 'ingress ID|||code|', name: 'ingress||group||', t: 'date||||', startedAt: 'started|||time|', endedAt: 'ended|||time|', durationMinutes: 'ingress duration|minutes|sum|minutes|',
      inputType: 'input type||group||', status: 'status||group|status|', roomName: 'room||||', sessionId: 'session ID|||code|', transcoded: 'transcoded ingresses|count|sum||',
      audioOnly: 'audio-only ingresses|count|sum||', billableMinutes: 'billable ingress minutes|minutes|sum||', region: 'region||group||', error: 'error||group||',
    },
  },
  inference: {
    subjects: { model: 'model' }, area: 'Inference', ...DAILY, describe: 'LiveKit Inference per day and per model (STT, LLM, TTS, realtime): requests, latency, tokens, characters, errors and cost',
    fields: {
      t: 'date||||', model: 'model||group||', provider: 'provider||group||', component: 'model type||group|kind|', agents: 'used by||||',
      requests: 'inference requests|count|sum||', latencyP50Ms: 'model latency p50|ms|avg||up', latencyP95Ms: 'model latency p95|ms|avg||up', sttMinutes: 'STT minutes|minutes|sum||',
      inputTokens: 'input tokens|tokens|sum||', outputTokens: 'output tokens|tokens|sum||', cachedTokens: 'cached tokens|tokens|sum||', ttsCharacters: 'TTS characters|characters|sum||',
      errors: 'inference errors|count|sum||up', costUsd: 'inference cost|USD|sum|usd|up',
    },
  },
  issues: {
    subjects: { agent: 'agent' }, noun: 'recurring errors', area: 'Logs', grain: 'entity', describe: 'Recurring errors and warnings from agent, platform and client logs over the last 7 days: message, level, affected agent, events, sessions, first and last seen, trend',
    list: ['message', 'level', 'agent', 'events', 'sessions', 'lastSeen', 'trend'],
    fields: {
      issueId: 'issue ID||count|code|', message: 'error message|||code|', level: 'level||group|level|', source: 'source||group||', layer: 'layer||group||', agent: 'agent||group||',
      agentType: 'agent type||group||', logger: 'logger||group||', codeSite: 'code location|||code|', events: 'log events|count|sum||up', sessions: 'sessions affected|count|sum||up',
      firstSeen: 'first seen|||ago|', lastSeen: 'last seen|||ago|', trend: 'trend||group||',
    },
  },
  deployments: {
    subjects: { agent: 'agent' }, noun: 'deploys', area: 'Agents', grain: 'event', time: 't', status: 'generic', describe: 'Agent deployments over 60 days, one row per deploy: version, agent, status (live, replaced, rolled back, build failed, deploying), who deployed it, the change',
    list: ['agent', 'version', 'deployedAt', 'status', 'deployedBy', 'change'],
    fields: {
      version: 'version||count|code|', agent: 'agent||group||', agentType: 'agent type||group||', t: 'date||||', deployedAt: 'deployed|||time|', status: 'status||group|status|',
      deployedBy: 'deployed by||group||', buildSeconds: 'build time|s|avg|duration|', region: 'region||group||', change: 'change||||',
    },
  },
  billing: {
    area: 'Billing', grain: 'monthly', time: 'month', describe: 'Billing line items per month on the Scale plan: quantity, what the plan includes, billable usage, price and cost',
    list: ['item', 'category', 'quantity', 'unit', 'billable', 'costUsd'],
    fields: {
      month: 'month||group||', item: 'line item||||', category: 'billing category||group||', quantity: 'quantity|||number|', unit: 'unit||||', included: 'included in plan|||number|',
      billable: 'billable quantity|||number|', unitPriceUsd: 'unit price|USD||usd|', costUsd: 'cost|USD|sum|usd|up', status: 'invoice status||group|status|',
    },
  },
  quotas: {
    noun: 'limits', area: 'Limits', grain: 'entity', describe: 'Project limits and quotas: each limit, its peak use in the last 7 days and how close it is',
    list: ['name', 'category', 'peak', 'limit', 'usagePercent', 'status'],
    fields: {
      name: 'limit||count||', category: 'category||group||', limit: 'limit|||number|', peak: 'peak use|||number|', unit: 'unit||||', usagePercent: 'limit used|%|max|percent|up', status: 'status||group|status|',
    },
  },
  voices: {
    noun: 'voices', area: 'Voices', grain: 'entity', describe: 'The voice library: text-to-speech voices to pick from, by provider (Cartesia, ElevenLabs, Inworld, Rime, Deepgram), language, accent and gender, with the models that speak them and how much each is used',
    list: ['name', 'provider', 'language', 'accent', 'gender', 'usedBy', 'ttsCharactersLast30Days'],
    fields: {
      voiceId: 'voice ID||count|code|', name: 'voice||||', provider: 'provider||group||', language: 'language||group||', accent: 'accent||group||', gender: 'gender||group||',
      models: 'TTS models||||', usedBy: 'used by||||', inUse: 'voices in use|count|sum||', ttsCharactersLast30Days: 'TTS characters, last 30 days|characters|sum||',
    },
  },
  customVoices: {
    noun: 'custom voices', area: 'Voices', grain: 'entity', status: 'generic', describe: "The project's custom voices: voices cloned from a recording, with tier (Instant or Pro), language, status (available, processing, partial, failed), providers and which agents use them",
    list: ['name', 'tier', 'language', 'status', 'providers', 'usedBy', 'createdAt'],
    fields: {
      voiceId: 'voice ID||count|code|', name: 'custom voice||||', tier: 'tier||group||', language: 'language||group||', status: 'status||group|status|', providers: 'providers||||',
      defaultModel: 'default model|||code|', sampleSeconds: 'reference audio|s|avg|duration|', createdAt: 'created|||ago|', usedBy: 'used by||||', inUse: 'custom voices in use|count|sum||', ttsCharactersLast30Days: 'TTS characters, last 30 days|characters|sum||',
    },
  },
  access: {
    noun: 'members, keys and webhooks', area: 'Settings', grain: 'entity', describe: 'Project members, API keys and webhooks',
    list: ['kind', 'name', 'email', 'role', 'owner', 'createdAt'],
    fields: {
      kind: 'kind||group||', name: 'name||||', email: 'email||||', role: 'role||group||', apiKey: 'API key|||code|', owner: 'owner||||', url: 'URL|||code|', createdAt: 'created|||ago|',
    },
  },
};

// One field's meaning, parsed: { label, unit, agg, format, bad }
export function fieldMeta(table, field) {
  const s = SCHEMA[table]?.fields?.[field];
  if (s == null) return null;
  const [label, unit, agg, format, bad] = s.split('|');
  return { label: label || field, unit: unit || '', agg: agg || '', format: format || '', bad: bad || '' };
}

// The tables a piece of DIL reads, so a card only carries the data it uses.
export const tablesUsed = (dil) => [...new Set([...String(dil).matchAll(/\bdata\.([A-Za-z_]\w*)/g)].map((m) => m[1]))].filter((t) => t in SCHEMA).sort();

// Shape facts code needs per table: how many rows and dates, and the latest date ("today" in the data).
export function dataFacts(data) {
  const out = {};
  for (const [table, rows] of Object.entries(data ?? {})) {
    const tf = SCHEMA[table]?.time;
    const dates = tf ? [...new Set(rows.map((r) => r[tf]))].sort() : [];
    const subjects = Object.fromEntries(Object.entries(SCHEMA[table]?.subjects ?? {}).map(([key, field]) => [key, [...new Set(rows.map((r) => r[field]).filter(Boolean))].sort()]));
    out[table] = { rows: rows.length, dates: dates.length, latest: dates.at(-1) ?? null, subjects };
  }
  return out;
}
