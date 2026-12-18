<img width="1726" height="944" alt="CleanShot 2026-12-17 at 11 15 33 PM" src="https://github.com/user-attachments/assets/ced3d21b-588f-477f-a5b3-de03f913eac3" />

# LiveKit GenUI Chat

A chat with Claude that answers in live UI built from LiveKit's Bytes design system, modelled on
ChatGPT's Intelligent UI. The model writes DIL (Markdown, catalog tags and small JS expressions);
it is compiled, run in a locked-down Web Worker, diffed into UI operations, and drawn with Bytes
components. Answers build in with the "Ghost" reveal.

Today every number in an answer is made up by the model. The next step is real data.
`docs/GENUI-PRIMER.md` explains the whole pipeline.

It works, just needs real data and a solid component catalog.

## Run

```bash
pnpm install
cp .env.example .env.local   # then set ANTHROPIC_API_KEY
pnpm dev
```

Open http://localhost:5199. The key is read by the dev server (`server/chat-api.js`) and never
reaches the browser. Restart `pnpm dev` after changing `.env.local`.

## Where things are

| Path | What |
| --- | --- |
| `src/chat/ChatApp.jsx` | The chat page: messages, composer, model and effort picker |
| `src/chat/system-prompt.js` | The model's instructions, generated from the catalog |
| `src/chat/api.js` | How the page asks Claude: `/api/chat` locally, the viewer's own account in a claude.ai artifact |
| `server/chat-api.js` | Dev-server route that streams Claude's reply (holds the API key) |
| `src/catalog/catalog.js` | Every component and prop the model may use |
| `src/catalog/composites/*.dil` | Prebuilt components written in DIL (StatTile, PlanCard) |
| `src/dil/` | Compiler, runtime, worker sandbox and the page-side bridge |
| `src/renderer/` | Draws UI operations with Bytes components; `reveal.js` holds the build-in animations |
| `vendor/` | Snapshot of Bytes and the Cloud dashboard charts from `livekit/web` (`pnpm sync:bytes`, `pnpm sync:cloud-charts`) |

## Other commands

- `pnpm test`: compiler, runtime and catalog tests.
- `pnpm build:artifact`: the chat as one HTML file (`dist-artifact/page.html`) for a claude.ai artifact, where it uses the viewer's own Claude account instead of an API key.
