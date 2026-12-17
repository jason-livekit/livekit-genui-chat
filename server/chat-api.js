// Dev-server endpoint for the chat demo: POST /api/chat streams Claude's reply.
// The API key stays here, on the server; the browser never sees it.
// Key: ANTHROPIC_API_KEY in .env.local (or an `ant auth login` profile).
import Anthropic from '@anthropic-ai/sdk';
import { DEFAULT_EFFORT, DEFAULT_MODEL, effortFor, findEffort, findModel } from '../src/chat/models.js';

export function chatApi(env) {
  return {
    name: 'genui-chat-api',
    configureServer(server) {
      server.middlewares.use('/api/chat', async (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        const send = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');

        let stream;
        req.on('close', () => stream?.abort());
        try {
          const body = JSON.parse(await readBody(req));
          const messages = (body.messages ?? [])
            .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content)
            .map((m) => ({ role: m.role, content: m.content }));
          // Loaded through Vite so the prompt's ?raw imports of the composite sources work.
          // The page names its prompt; the text always comes from here, never from the browser.
          const SYSTEM_PROMPT = body.prompt === 'voice'
            ? (await server.ssrLoadModule('/src/voice/prompt.js')).VOICE_PROMPT
            : (await server.ssrLoadModule('/src/chat/system-prompt.js')).SYSTEM_PROMPT;
          const client = env.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }) : new Anthropic();
          // Only ids from the picker's lists are accepted.
          const model = findModel(body.model) ?? findModel(DEFAULT_MODEL);
          // the chosen effort, stepped down to one this model takes (null: it takes none)
          const effort = effortFor(model, (findEffort(body.effort) ?? findEffort(env.CHAT_EFFORT) ?? findEffort(DEFAULT_EFFORT)).id)?.id ?? null;

          stream = client.beta.messages.stream({
            model: model.id,
            max_tokens: 64000,
            // Adaptive thinking, with effort trading depth for speed. Summaries are opt-in:
            // they feed the "what it's doing" line in the chat. Haiku 4.5 predates adaptive
            // thinking and effort, so it gets a fixed thinking budget instead.
            thinking: model.thinking === 'budget'
              ? { type: 'enabled', budget_tokens: 16000 }
              : { type: 'adaptive', display: 'summarized' },
            ...(effort ? { output_config: { effort } } : {}),
            // If a safety classifier declines, retry on Anthropic's recommended fallback model.
            ...(model.fallbacks ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
            system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
            messages,
          });
          send({ type: 'start', model: model.id, effort });
          for await (const event of stream) {
            if (event.type !== 'content_block_delta') continue;
            if (event.delta.type === 'text_delta') send({ type: 'text', text: event.delta.text });
            else if (event.delta.type === 'thinking_delta') send({ type: 'thinking', text: event.delta.thinking });
          }
          const final = await stream.finalMessage();
          if (final.stop_reason === 'refusal') send({ type: 'error', message: 'The model declined this request.' });
          send({ type: 'done', stopReason: final.stop_reason, model: final.model, usage: final.usage });
        } catch (error) {
          send({ type: 'error', message: describeError(error) });
        }
        res.end();
      });
    },
  };
}

function describeError(error) {
  if (error instanceof Anthropic.AuthenticationError) return 'The API key is missing or invalid. Put ANTHROPIC_API_KEY in .env.local and restart `pnpm dev`.';
  if (error instanceof Anthropic.RateLimitError) return 'Rate limited by the API. Wait a moment and try again.';
  if (error instanceof Anthropic.APIError) return `API error ${error.status ?? ''}: ${error.message}`;
  if (error instanceof Anthropic.AnthropicError) return error.message.includes('API key') || error.message.includes('apiKey')
    ? 'No API key found. Put ANTHROPIC_API_KEY in .env.local and restart `pnpm dev`.'
    : error.message;
  if (error?.name === 'AbortError') return 'Stopped.';
  return error?.message ?? String(error);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; });
    req.on('end', () => resolve(data || '{}'));
    req.on('error', reject);
  });
}
