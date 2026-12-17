import { createServer } from 'vite';
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'silent' });
const { SYSTEM_PROMPT } = await s.ssrLoadModule('/src/chat/system-prompt.js');
console.log(SYSTEM_PROMPT.slice(0, 2600)); console.log('...\nchars:', SYSTEM_PROMPT.length);
await s.close();
