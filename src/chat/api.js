/*
 * How a reply is asked for. Same events either way ({type: 'thinking' | 'text' | 'error', ...}):
 *   local    POST /api/chat on the dev server, which streams Claude with our API key
 *   artifact claude.use("sample") inside claude.ai: the viewer's own Claude account, no key.
 *            No system prompt there, so the instructions go in a leading user turn,
 *            and no thinking stream: the trace shows "Thinking" until text arrives.
 *
 * prompt: another page's instructions in place of the chat's, as { name, text }. The dev server
 * looks the name up itself (it never takes instructions from the browser); the artifact sends the text.
 */
import { SYSTEM_PROMPT } from './system-prompt.js';

// Inside a claude.ai viewer `window.claude` exists before any page script runs.
export const IN_ARTIFACT = typeof window !== 'undefined' && !!window.claude;
let samplePromise = null;
export const getSample = () => (samplePromise ??= IN_ARTIFACT ? window.claude.use('sample').catch(() => null) : Promise.resolve(null));

export function streamChat(messages, opts) {
  return IN_ARTIFACT ? sampleChat(messages, opts) : serverChat(messages, opts);
}

// Local dev: the dev server's /api/chat (server-sent events).
async function serverChat(messages, { model, effort, signal, onEvent, prompt }) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, model, effort, prompt: prompt?.name }),
    signal,
  });
  if (!res.ok || !res.body) throw new Error(`The chat server answered ${res.status}. Is \`pnpm dev\` running?`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let cut;
    while ((cut = buffer.indexOf('\n\n')) >= 0) {
      const chunk = buffer.slice(0, cut);
      buffer = buffer.slice(cut + 2);
      if (chunk.startsWith('data: ')) onEvent(JSON.parse(chunk.slice(6)));
    }
  }
}

// The tier a named model falls back to if this viewer can't use it.
const TIER = {
  'claude-haiku-5-5': 'quick', 'claude-haiku-4-5': 'quick',
  'claude-sonnet-5-5': 'default', 'claude-sonnet-5': 'default', 'claude-sonnet-4-6': 'default',
};

// What to tell the viewer for each sample failure (codes, never messages).
const SAMPLE_ERRORS = {
  not_granted: "Claude wasn't allowed for this page. Reload to be asked again.",
  sampling_disabled: "Claude isn't available on this account.",
  rate_limited: 'Too many requests, or a usage limit was reached. Try again in a bit.',
  session_expired: 'Your Claude session expired. Sign in again and reload.',
  refused: 'Claude declined this request. Try asking differently.',
  prompt_too_large: 'The conversation got too long. Start a new chat.',
  empty_completion: 'Claude returned nothing. Try asking for less at once.',
};

async function sampleChat(messages, { model, effort, signal, onEvent, prompt }) {
  const sample = await getSample();
  if (!sample) throw new Error('Claude is not available in this view.');
  // only these efforts exist here; anything higher runs as high
  const e = ['low', 'medium', 'high'].includes(effort) ? effort : 'high';
  try {
    await sample([{ role: 'user', content: prompt?.text ?? SYSTEM_PROMPT }, ...messages], {
      model, effort: e, modelTier: TIER[model] ?? 'complex', cache: false, signal,
      onText: ({ delta }) => onEvent({ type: 'text', text: delta }),
    });
  } catch (err) {
    if (err?.code === 'cancelled') { const abort = new Error('Stopped.'); abort.name = 'AbortError'; throw abort; }
    onEvent({ type: 'error', message: SAMPLE_ERRORS[err?.code] ?? `Claude had a problem answering${err?.code ? ` (${err.code})` : ''}. Try again.` });
  }
}
