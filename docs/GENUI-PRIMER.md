# Streamed Generative UI: primer for a coding agent

Audience: an AI coding agent that will design or build systems in this family with Jason (LiveKit growth design; not a hand-coder; wants plain language in replies to him, fast execution, few question rounds once a step is decided). This file is written agent-to-agent. It is dense on purpose. Read all of it before proposing architecture. Where a claim is about this repo it cites the file; where it is about ChatGPT it comes from OpenUI's reverse-engineering article (https://www.openui.com/blog/how-chatgpt-intelligent-ui-works) and is marked as such; where it is inference it says so.

Reference implementation: `~/Projects/livekit-genui` (this repo). Working state and gotchas: `docs/HANDOFF.md`. Plan doc with milestones: https://claude.ai/code/artifact/e5578a97-f125-4d0e-b52c-a5b7e25bef38.

---

## 0. The one-paragraph model

A language model answers in a text format that is a superset of Markdown: prose lines, plus tags naming components from a fixed catalog, plus tiny JavaScript expressions and state declarations. Call the format DIL (the name the article attributes to ChatGPT's internal language; treat the expansion as unknown). The stream is recompiled on every chunk, tolerant of being cut mid-token, into a small JavaScript program plus a table of text constants. That program runs in a sandbox (a locked-down Web Worker) that owns all state and all functions, renders a virtual tree, diffs it against the previous tree, and emits flat UI operations (CREATE / SET / PLACE / REMOVE). A renderer on the page applies those ops to a node map and draws each node with a real design-system component. User events go back as `fn#id(args)` tickets into the sandbox, which updates state, re-renders, and emits more ops. No model call is needed for interaction; the model is only re-invoked when the UI explicitly asks for a new turn. The single source of truth binding model, compiler and renderer is the component catalog.

The rest of this document unpacks why each of those choices exists, what breaks if you change it, and what the pattern makes possible.

---

## 1. What problem this solves (the inductive core)

Chat models output text. Text is a poor medium for anything the user wants to *operate*: choose among options, tune a number and see a derived value change, filter a table, compare plans, fill a form, watch a metric. The historical workarounds each fail somewhere:

- Markdown only: no state, no interaction, no design system. Tables and lists are the ceiling.
- Tool call → fixed widget (Vercel `streamUI` style, OpenAI Apps SDK style): the developer pre-builds each widget; the model only picks one and fills its props. Safe and on-brand, but the space of UIs is the space of widgets someone already built. No composition.
- Model writes HTML/React and you run it (artifacts, v0, Claude artifacts): unbounded expressiveness, but off-brand by default, slow (whole program before anything is usable), unsafe without heavy isolation, hard to stream incrementally, and every answer is a new codebase.
- Model emits JSON UI trees (A2UI-style, json-render style): composable and safe, but JSON is token-expensive, unpleasant to stream (partial JSON is invalid JSON), and models write it less fluently than markup. State and derived values need a separate expression system anyway.

The DIL pattern sits deliberately in the middle: composition like code, safety and brand like a widget library, streaming like Markdown. The insight worth internalizing: **the model writes in a language optimized for the model (looks like MDX/Svelte, which it has seen billions of tokens of), the client receives a protocol optimized for the client (flat ops, plain data), and a compiler on the server translates between them.** Every other property falls out of separating those two representations.

Properties you get, and which component of the pipeline is responsible:

| Property | Where it comes from |
|---|---|
| UI appears while the model is still writing | tolerant parser + recompile-per-chunk + diffing runtime |
| Always on-brand | catalog: only known components, only token-valued props, renderer owns all styling |
| Interactive without more model calls | state + handlers live in the sandboxed runtime; events never leave the client |
| Cheap updates during streaming | constants table: text-only changes resend strings, not the program |
| State survives recompiles | `useState` keyed by variable name, not by call order |
| Safe to run model-written code | worker lockdown + `__dilSafe` wrapping + renderer-side `sanitize()` |
| Model can be corrected | compiler diagnostics fed back as `<compiler_notes>` next turn |
| Degrades to plain text (SIP/voice/email) | `fallbackMarkdown()` from the AST |
| Data the model shouldn't retype | model data bindings (`turn…product0` refs), server-resolved components (`AsyncImage`) |
| Hand control back to the model | `GenUI.issueNewTurn(text)` from a handler |

If you are asked to build something "like this", check each row and decide deliberately whether you need it. Most mistakes come from dropping a row without noticing (e.g. no keyed state → sliders reset to default every streamed chunk).

---

## 2. Architecture, end to end

```
 SERVER SIDE                                   │ CLIENT SIDE
                                               │
 model ──stream──▶ DIL text (accumulating)     │
                     │                         │
                     ▼                         │
                 parseDIL (tolerant)           │
                     │  AST + recovery[]       │
                     ▼                         │
                 compileDIL ──▶ { code,        │
                     ▲            constants,   │
                     │            appData,     │     ┌──────── sandbox (Worker) ────────┐
           catalog ──┘            diagnostics, │ ──▶ │ runtime.load({code?,constants})  │
                                  fallback }   │     │  run program → virtual tree      │
                                               │     │  expand composites / server comps│
                                               │     │  reconcile vs last tree          │
                                               │     │  → ops[] + state snapshot        │
                                               │     └───────────────┬──────────────────┘
                                               │                     │ ops (plain data; fns as {fn:id})
                                               │                     ▼
                                               │     renderer.apply(ops) → node map → React
                                               │       sanitize(type, props) via catalog
                                               │       → real design-system components
                                               │                     │
                                               │     user event ─────┘  invoke(fnId, args)
                                               │       → runtime handler → setState → re-render → ops
                                               │     GenUI.issueNewTurn(text) → new user turn → model
```

In ChatGPT (per the article, observed Oct 2026 on web, GPT-6): the server recompiles the *whole* response roughly every 290 ms (not incrementally) and streams it over SSE as JSON-Patch-like `{"o":"patch","v":[{p,o,v}]}` events (`append`/`replace`) into message metadata `model_dil_v2` = `{code, constants, fallbackMarkdown, appData.opGenui:{componentResults, modelDataBindings}}`. The client never parses DIL. The runtime runs in a Web Worker inside a hidden `sandbox="allow-scripts"` iframe with CSP `default-src 'none'`; ops cross to the page as binary integer sequences plus a string table (layout not published). In one capture (6,341 chars, 84 updates, 18.7 s), 52 updates resent the full program, 14 were constants-only, 10 were "inside an unfinished tag"; resent code was 83% of ~275 KB. So the constants trick helps but structural churn dominates; an incremental parser (OpenUI's approach, §14) is the obvious improvement. In this repo everything runs in the browser for inspectability (compile on the page, runtime in a worker). The split "server = DIL + compiler, client = ops + renderer" is a *logical* split. Physically, choose per product: compiling on the server lets you hide the catalog contract, attach tool data, and keep the client thin; compiling on the client is simpler and fine for a demo. The sandbox boundary is the part that must stay physically real.

### 2.1 Files in this repo, by stage

| Stage | File | Responsibility |
|---|---|---|
| Contract | `src/catalog/catalog.js` | every component: kind, group, doc, props spec, example. `allowed()`, `defaultOf()`, `sanitize()` |
| Token words | `src/renderer/tokens.js` | maps token names (`fg3`, `accent`, `lg`) → Bytes classes; enum lists derive from these keys |
| Composites | `src/catalog/composites/*.dil` + `index.js` | prewritten DIL components compiled once with `{composite: name}` |
| Prompt | `src/chat/system-prompt.js` | system prompt *generated* from catalog + composite sources + examples |
| Parse + compile | `src/dil/compile.js` | `parseDIL`, `compileDIL`, `fallbackMarkdown` |
| Runtime | `src/dil/runtime.js` | hook store, function tickets, composite expansion, reconcile → ops |
| Sandbox | `src/dil/worker.js`, `src/dil/host.js` | lockdown, message protocol, 2s watchdog |
| Renderer | `src/renderer/renderer.jsx`, `components.jsx`, `cloud-charts.jsx` | op application, `RENDER` map type→Bytes component, chart adapters |
| Live wiring | `src/chat/live-message.js` | per-reply pipeline: rAF-throttled recompile, send program vs constants only, frame recording for replay |
| Model I/O | `server/chat-api.js`, `src/chat/api.js` | Anthropic streaming with key (local) or artifact `sample` capability |
| Feedback loop | `src/chat/ChatApp.jsx` `notesFor()` | diagnostics → `<compiler_notes>` prefix on the next user message |
| Tests | `tests/compile.test.js`, `tests/catalog.test.js` | article parity (op table), partial-stream recovery, catalog ↔ renderer ↔ Bytes source agreement |

---

## 3. The language (DIL), precisely

What this repo accepts (mirrors the article's examples; `src/chat/system-prompt.js` is the model-facing spec):

```
## Team plan estimate
Drag the slider to see the **monthly price** for your team.
{@body const [seats,setSeats] = DIL.useState(8)}
{@body const price = seats*29}
<box border padding={3} gap={2}>
  <slider min={1} max={50} value={seats} onChange={setSeats}/>
  <title size="xl">${price}/mo</title>
</box>
```

Grammar facts:

- Top level is line-oriented Markdown: `#`..`####` headings, one paragraph per line, `**bold**`, `` `code` ``. No lists/tables/links/images in Markdown form; those are components. (Design choice: keep the Markdown subset tiny so the parser stays trivially tolerant; anything structured goes through the catalog where it is validated.)
- `{@body stmt}`: one statement each. Only two forms are recognized: `const [x, setX] = DIL.useState(init)` and `const name = expr`. Anything else is wrapped as a guarded statement. Body statements are hoisted: they run top-to-bottom at the start of every render regardless of where they appear in the stream. That includes inside an element; inside `{#each}` or `{#if}` they are dropped with a `body_in_block` diagnostic (a hook in a loop or branch would break, and the loop variable isn't in scope at the top).
- `{expr}` in text or as attribute value. `name="lit"`, `name={expr}`, bare `name` = true. Numbers/booleans/quoted strings inside braces are classified as literals at compile time (so they can be validated).
- `{#if c}…{:else if c}…{:else}…{/if}`, `{#each list as item, i}…{/each}` (Svelte syntax: the model knows it; it is unambiguous to scan; braces never collide with tags).
- Tags: only catalog names. Self-closing or closed. Handlers: `onChange={setX}` or `onClick={() => …}`.
- Globals visible to model code: `DIL` (useState, useConstants, useAppData, render), `GenUI` (issueNewTurn, copy, openUrl, openEntityDetail), plus standard JS built-ins (frozen). Not visible: network, timers, messaging, eval/Function, DOM.

Why markup instead of JSON (this matters when someone proposes "just use JSON"):
1. Token efficiency: `<badge variant="accent">Fits you</badge>` vs `{"type":"badge","props":{"variant":"accent"},"children":["Fits you"]}`; markup is about 2x fewer output tokens for the same UI (OpenUI benchmark: 1,362 vs ~2,800–3,300 tokens per screen), which is also about 2x less time to a finished screen.
2. Streamability: a prefix of markup is mostly meaningful; a prefix of JSON is syntactically invalid until closers arrive. Tolerant JSON parsers exist but must guess structure.
3. Fluency: models have seen vast amounts of HTML/JSX/MDX/Svelte; error rates on markup are lower and prose interleaves naturally.
4. Prose and UI are the same stream. No mode switch, no "now call the UI tool".

### 3.1 Compiled output shape

`compileDIL(src)` returns `{ code, display, constants, appData, recovery, diagnostics, fallback, asyncRequests }`. For the example above (verified by `tests/compile.test.js`):

- `constants = {0:"Team plan estimate", 1:"Drag the slider to see the ", 2:"monthly price", 3:" for your team.", 4:"$", 5:"/mo"}`
- `code` is roughly:

```js
function __dilSafe(evaluate, failureValue) { try { return evaluate(); } catch { return failureValue; } }
DIL.render(__dil.jsx(() => {
  const __dilConstants = DIL.useConstants();
  const __dilModelDataBindings = DIL.useAppData((a) => a.opGenui?.modelDataBindings ?? {});
  const [seats, setSeats] = DIL.useState(8, { key: "seats" });
  const price = __dilSafe(() => seats*29, undefined);
  return __dil.jsx(__dil.Fragment, null,
    __dil.jsx("title", { size: "xl" }, __dilConstants["0"]),
    __dil.jsx("text", null, __dilConstants["1"], __dil.jsx("bold", null, __dilConstants["2"]), __dilConstants["3"]),
    __dilSafe(() => __dil.jsx("box", { border: true, padding: 3, gap: 2 },
      __dilSafe(() => __dil.jsx("slider", { min: 1, max: 50, value: seats, onChange: setSeats }), null),
      __dil.jsx("title", { size: "xl" }, __dilConstants["4"], __dilSafe(() => price, null), __dilConstants["5"])), null));
}, { key: "body:2" }));
```

Load-bearing details (all from the article, all kept here):

- **Constants table.** Every literal text run becomes `__dilConstants["k"]`. While the model is mid-sentence, only the constants change; the program text is byte-identical, so the client sends `{constants}` only and the runtime re-renders without re-evaluating a new function. `live-message.js` `push()` checks `sent.code === c.code` to choose "text only" vs "program". This is the main reason streaming feels cheap.
- **Keyed state.** `DIL.useState(init, {key: "seats"})`. The compiler injects the variable name as the key. Recompiling (which happens on every chunk) creates a new function, but state is looked up by key, so a slider the user already dragged keeps its value while more of the answer streams in. Positional hooks (React-style) would scramble when the model inserts a new `useState` above an existing one. `load(…, {stableKeys:true})` is the default; `false` resets the store on a new program.
- **`__dilSafe` everywhere model code appears.** Any expression, attribute, condition, loop source or element containing an expression is wrapped; a throw yields `null`/`undefined` for that spot only. A typo in one expression blanks one value, not the answer. The `\u0001…\u0002` markers in `display` exist only so the inspector can highlight model-authored code; they're stripped from `code`.
- **Root key `body:N`.** The root component's key includes the body-statement count, so adding a statement is a structural change.
- **Literals validated at compile time, expressions at render time.** `invalid_literal` is caught by the compiler; a computed value is caught by `sanitize()` in the renderer. Both are needed: the model can write `variant={x > 3 ? "danger" : "bogus"}`.

### 3.2 Tolerant parsing (the streaming contract)

`parseDIL` must accept any prefix of a valid document and produce the best UI for that prefix. Rules (in `compile.js` header):

| Situation at the cut | Action | recovery code |
|---|---|---|
| unfinished `{expr}`, `{@body}`, `{#…}` | dropped until its `}` arrives | `unterminated_braced_value` |
| unfinished `<tag attr="…` | dropped | `unterminated_tag` |
| open element/block **with** content | auto-closed | `unclosed_block` (dropped=false) |
| open element/block **without** content | dropped | `unclosed_block` (dropped=true) |
| partial plain text | kept (word by word appearance) | — |
| a lone trailing `*` | held back (may be half of `**`) | — |

Brace matching skips string literals (`"`, `'`, `` ` ``) so `{"}"}` doesn't close early. Dropping empty containers prevents a flash of an empty bordered box before its first child arrives. Auto-closing non-empty containers is what makes layout appear progressively.

Recovery entries are *expected during streaming* and are not shown to the model. Diagnostics (`unknown_component`, `unknown_prop`, `invalid_literal`) are *model mistakes* and are fed back.

### 3.3 Fallback

`fallbackMarkdown(nodes)` walks the AST and produces Markdown: headings, paragraphs, text inside non-interactive components; interactive components are omitted; computed values are omitted (not evaluable without the runtime). Use it for clients that can't run the program: SIP callers, TTS for voice, notifications, email, search indexing, logging. For LiveKit specifically, the voice agent can speak the fallback while a screen client renders the full UI from the same answer.

---

## 4. The runtime and ops protocol

`createRuntime(hooks)` in `src/dil/runtime.js`. Responsibilities:

1. `load({code?, constants?, appData?}, opts)` → evaluate program (if code changed) via `new Function('DIL','__dil','GenUI', code)`; render; return `{ops, error}`. If the new program throws at load or render, restore the previous program/constants/appData and re-render the old one: **the last good UI stays on screen** and an error string is returned. This is what makes a broken final chunk harmless.
2. Render = `expand(rootEl)` into a plain tree: functions called, fragments flattened, composites expanded by calling their compiled component, `AsyncImage` resolved from `appData.opGenui.componentResults[id]` (placeholder while loading), strings/numbers become `{type:'text', text}` nodes.
3. `reconcile(parent, oldTree, newTree)` by index: same type (and same text-node-ness) → emit `SET` for changed props / text, recurse; otherwise `REMOVE` old and `CREATE` new subtree. Extra old children are removed.
4. Functions never leave: `serProps` replaces each function with `{fn: id}` from a stable `fnToId` map. `invoke(id, args)` calls the real function. Note setters are memoized per key, so `onChange={setSeats}` keeps the same fn id across renders (no SET churn); inline arrows create new functions each render and therefore new ids — harmless but produces `SET onClick` ops.
5. `invoke` only re-renders if a setter actually changed a value (`Object.is`). State set before a handler throws still counts.

Op vocabulary (flat, JSON-safe, order-significant). The article observed CREATE/SET/PLACE in ChatGPT, binary-encoded; REMOVE and the JSON form are this repo's:

```
CREATE  {id, type, text}         new node; text non-null means a text run
SET     {id, prop, value}        value is plain data or {fn:id}; prop "text" updates a text run
PLACE   {id, parent, index}      parent 0 = root; insert at index
REMOVE  {id}                     detach + drop subtree
```

First render of the article example is 13 grouped lines; dragging the slider to 9 yields exactly `SET #9 value = 9`, `SET #12 text = "261"` (asserted in tests). That minimality is the point: the renderer does almost no work per interaction, and the op log is a perfect audit trail / replay source.

Why flat ops instead of shipping a tree or a vDOM patch format: ops are trivially serializable across any boundary (worker postMessage, WebSocket, LiveKit data channel, a log file), renderers in any language can apply them (React, SwiftUI, Android, terminal), and they're replayable. If you build a native or voice-adjacent client, you implement only `apply(ops)` + a type→component map.

Known limitation of this reconciler: index-based, no keys. Inserting a node at the top of a list re-creates every sibling after it (state is in the runtime, so nothing is lost, but DOM focus/animation may be). Add keyed reconciliation if lists reorder or if enter/exit transitions matter (milestone 6).

### 4.1 The sandbox

`src/dil/worker.js`: before any model code runs, it saves private references to `postMessage`/`addEventListener`/`Function`, then strips or stubs from the global scope: `fetch, XMLHttpRequest, WebSocket, EventSource, importScripts`, all timers, `postMessage/addEventListener/BroadcastChannel/MessageChannel/close`, `eval`, `Function`, and the `.constructor` of every function prototype (closing `(()=>{}).constructor('…')`). It freezes `Object, Array, JSON, Math` and core prototypes. Stubs report `{type:'blocked', api}` so the inspector can show attempted escapes. The only channel out is the saved `post`, carrying `result` / `modelCall` / `action` messages.

`src/dil/host.js`: page-side proxy. Every request has a 2s watchdog; a worker that doesn't answer (infinite loop in model code) is terminated and replaced, and pending calls resolve with `restarted:true`; `live-message.js` then clears and replays the latest text. State is lost on restart (acceptable; the alternative is a frozen tab).

Defense in depth, three layers, each sufficient for a different failure:
1. compile time: unknown tags/props/literals stripped;
2. runtime: model code can't reach network, DOM, timers, or the page;
3. renderer: `sanitize(type, props)` replaces any value not in the catalog spec with the default; `link` only accepts `https://`; components never receive raw class names or styles. A model expression can produce any JS value; it can never produce arbitrary styling or markup.

Not covered (be honest about these if asked): CPU exhaustion inside the 2s budget, memory blowup, large outputs, social engineering in rendered text, `issueNewTurn` spam (rate-limit it), data exfiltration via `openUrl` (route through a confirm). A production system should add an op-count / tree-size cap and a per-turn invoke budget.

---

## 5. The catalog is the system

`src/catalog/catalog.js`. Everything else reads it. One entry:

```js
progress: {
  kind: 'primitive', group: 'Feedback',
  doc: 'A bar showing how full something is.',
  props: { value: { type:'number' }, max: { type:'number' }, variant: { enum: keys(PROGRESS) } },
  example: '<progress value={8200} max={50000}/>',
}
```

Spec fields: `enum` (first = default unless `default` given), `type` (`string|number|boolean|array|any`), `space` (0–8 spacing step), `fn` (handler), `doc` (for the model), `default: undefined` (the `OFF` helper: optional modifier absent unless set — needed so e.g. `surface` doesn't default on). Entry flags: `kind` (`primitive` = drawn by renderer; `server` = resolved by server, patched into appData; `composite` = prewritten DIL), `inline` (sits inside a text line), `interactive` (omitted from fallback).

Four consumers, one contract:
1. **Prompt** (`system-prompt.js`) is generated: per group, `- <tag> doc Props: name: "a" | "b" (default "a"); …` + example; composites with their DIL source; 3 full examples. Never hand-edit component lists in the prompt.
2. **Compiler** validates tag/prop/literal.
3. **Renderer** sanitizes every prop on every render.
4. **Tests** (`tests/catalog.test.js`) check: every catalog primitive has a `RENDER` entry and vice versa; every enum value exists in the vendored Bytes source (parsing CVA variant maps); every example compiles with zero diagnostics. This is how "the model is allowed to say X" stays equal to "the design system can draw X". When Bytes changes (`pnpm sync:bytes`), the test tells you.

Props are design tokens, never CSS. `surface="bg1"`, `tone="fg3"`, `gap={3}`. The renderer maps token → class via `tokens.js`. This is what makes the output on-brand *by construction*: there is no way to express an off-brand color.

Composites (`StatTile`, `PlanCard`) are DIL written by humans, compiled once with `{composite: Name}` into `function Name(props){…}`, shipped to the runtime at startup (`defineComposites`), and used by the model like any tag. They are the right tool for "a recurring pattern we want to look exactly right": the model fills slots, the layout is ours. The prompt includes their source so the model understands what slots do.

Server-resolved components (`AsyncImage`): the compiler assigns an id and records `asyncRequests:[{id, query}]`; the runtime renders a loading placeholder until the server patches `appData.opGenui.componentResults[id] = {state:{is_loading:false, images:[…]}}` via a data-only `load({appData})`. Use this kind for anything that needs a backend: search results, product lookups, a live metric, a LiveKit room's participant list. The model declares intent; the server fulfills; no model round-trip.

Model data bindings: identifiers matching `turn\d+[A-Za-z_]+\d*` (e.g. `turn448791product0.price`, per the article) are rewritten to `__dilModelDataBindings["turn448791product0"].price`, read from `appData.opGenui.modelDataBindings`. Purpose: when a tool returned data, the model *references* it instead of retyping it, so numbers shown are exactly the tool's numbers (no transcription hallucination) and output is shorter. The server attaches the tool results under those names. This repo implements the rewrite and the data path but has no tools wired yet; it's the natural hook for milestone 4 (dashboard from events).

### 5.1 Charts as an example of adapting a real component library

The Cloud dashboard charts (`vendor/cloud`, synced from `~/code/web/apps/cloud`) take protobuf time series, pixel widths and box-plot summaries. The model can't and shouldn't write protobuf. `src/renderer/cloud-charts.jsx` defines a *model-shaped* data format (`[{t:"2026-10-16T09:00", Sessions:120, Errors:3}]`, `{label, samples}`, `{name, value}`) and adapts it, measures width, and renders the real component. General rule: **the catalog prop shape is designed for the model's convenience; the adapter absorbs the real component's API.** Keep adapters forgiving (missing `t` → hourly ending now; non-finite values dropped; empty → "No data yet").

---

## 6. Closing the loop with the model

- **Compiler notes.** After an answer finishes, `notesFor(live)` takes the last compiled frame's diagnostics. The next user message is sent as `<compiler_notes>\n- unknown_prop: <badge> has no "color" prop; stripped\n</compiler_notes>\n\n{user text}`. The prompt tells the model to fix those in the new answer and not mention them. The trace also offers "Ask Claude to fix these" which sends a turn with just the notes. This is cheap, self-correcting, and keeps the catalog strict without the model drifting.
- **`GenUI.issueNewTurn(text)`.** Called from a handler; the worker posts `modelCall`; the chat inserts it as a user message. Pattern: the UI collects structured choices in state, and a button composes them into a sentence (`"Set up the Ship plan for " + minutes + " minutes"`). This is how generated UI becomes a *conversation input device*, not just output. Use sparingly; every call is a model turn.
- **Other actions.** `copy`, `openUrl`, `openEntityDetail` post `action` messages; the host decides (clipboard, confirm-and-open, navigate). Add new action kinds here, not new globals.
- **What the model does not get back** (by default): runtime state. If the next turn should know the slider value, either `issueNewTurn` with it, or explicitly serialize `rt.state()` into the next message (design decision; adds tokens, enables "update the plan you showed me" follow-ups). ChatGPT (per article): `issueNewTurn` is the *only* path back; the synthetic message is stored exactly like a typed one with no marker; the model never otherwise sees UI state; follow-ups produce a new response and never mutate the existing UI; forms use `onSubmit` + a submit button calling `issueNewTurn` with the values. Comparable systems do sync state: A2UI `sendDataModel:true` attaches the surface data model to every client message; MCP Apps has `ui/update-model-context`. Consider both for LiveKit.
- **Feedback is our addition.** The article reports ChatGPT's prop diagnostics do *not* appear to reach the model, so it repeats mistakes. `<compiler_notes>` fixes that. A2UI (`VALIDATION_FAILED` errors) and OpenUI (`statementId` + hint listing valid components) do the same; OpenUI additionally runs a small sanitizer model that repairs only flagged lines (~7% of generations fail first-pass validation; ~90% of those repaired; <1% reach users broken). A line-local repair pass is a good production addition here.

---

## 7. Model I/O in this repo (practical)

- Local: `server/chat-api.js` (Vite middleware) streams `client.beta.messages.stream` with `thinking:{type:'adaptive', display:'summarized'}`, `output_config:{effort}`, system prompt cached (`cache_control: ephemeral`). Forwards `text` and `thinking` deltas as SSE. Key in `.env.local` only (never commit; this is a standing rule).
- Artifact: `src/chat/api.js` uses `claude.use('sample')`: viewer's own Claude account, no key, consent on first call, efforts low/medium/high, no system prompt slot (instructions sent as a leading user turn), no thinking stream, `onText({delta})`. Same pipeline downstream.
- Throughput: `live-message.update()` coalesces chunks to one recompile per animation frame. Compile is O(n) in answer length per frame; fine for answers up to tens of KB. For very long answers, cache parse of closed top-level nodes and reparse only the open tail (not implemented).

---

## 8. Design rules that fall out (use as a checklist)

1. One contract. Model docs, compiler validation, renderer sanitization and tests all derive from the catalog. If you find yourself writing an allowed-values list anywhere else, stop.
2. The model writes for itself; the client receives data. Don't make the model write the wire format; don't make the client parse the model format.
3. Every prefix renders. Any parser change must keep "any prefix of valid input → sensible UI + recovery notes"; add a partial-stream test for every new construct.
4. Key state by name. Never positional.
5. Separate text from structure (constants table) so streaming prose is cheap.
6. Fail locally. Wrap every model expression; keep the last good program on load/render failure; watchdog the sandbox.
7. Tokens, not styles. No prop accepts CSS, classes, colors or pixel values.
8. Composites for anything that must look exactly right; primitives for open composition.
9. Server components for anything needing I/O; model data bindings for anything a tool already knows.
10. Correct via feedback, not leniency. Strip invalid input, tell the model next turn. Being lenient (guessing what the model meant) makes the catalog fuzzy and drift accumulates. Exception: trivial coercions in `sanitize()` (`"5"`→5).
11. Always have a text fallback.
12. Make the pipeline observable. The inspector sidebars (raw DIL, compiled program, notes; ops, state, worker messages; replay by frame) are how you debug model behavior. Keep frame recording when you change the pipeline.

---

## 9. What you can and cannot do with it

Can (cheaply, with the existing pieces):
- Any answer that is a composition of catalog components with local state, derived values, conditionals, loops, and handlers: calculators, configurators, comparisons, plan pickers, filters over model-supplied data, small dashboards, forms whose submit is `issueNewTurn`, explainers with tabs/accordions, checklists.
- Restyle the whole output by changing the design system; no prompt change needed beyond regenerated docs.
- Render the same answer on web, native, or voice (fallback), because ops are platform-neutral.
- Replay any answer exactly from its frames; diff model versions by their op logs.
- Swap models (the language is plain text; any capable model can write it with the generated prompt).

Can, with server work:
- Live data: add `server` kind components and/or model data bindings; patch appData over time (data-only `load` re-renders without new code). Patching appData on a timer or from an event stream gives a *live* generated dashboard whose layout came from the model once and whose numbers update forever without model calls.
- Tool-backed answers: run tools before/while the model writes, bind results by name.
- Persistence: serialize `{dil, state, appData}`; reload later into a fresh runtime → identical UI with the user's state.

Cannot (by design; don't promise these without changing the design):
- Arbitrary visuals: no custom CSS, canvas, SVG, animation beyond what components offer. Add a component instead.
- Network or timers from model code (no polling, no fetch). Liveness must come from the host via appData.
- Effects/lifecycle (`useEffect`), refs, async in model code. Only `useState` and pure expressions.
- Markdown lists/tables/links in prose form (by this repo's choice; components instead).
- Model sees UI state automatically (it doesn't; see §6).
- Strong isolation guarantees against a determined adversary in a shared-origin worker beyond what's listed in §4.1; for untrusted multi-tenant use, run the runtime in a cross-origin iframe/worker or on the server and ship only ops.

---

## 10. Applications (why Jason cares; reason from these)

The general shape: **intent or event in → model composes a UI from our design system → the UI is live and operable → structured results flow back.** The pattern is most valuable where (a) the space of useful screens is large and long-tailed, so pre-building them is impossible, (b) the brand and correctness bar is high, so free-form code generation is unacceptable, and (c) latency matters, so streaming matters.

LiveKit-specific threads already in the plan:
- **Goal 1, just-in-time dashboard from events (milestone 4).** Agent/room events, metrics and errors arrive; the model picks what matters and composes a dashboard hero from the real Cloud charts; numbers are bound data (model data bindings / server components), not model-typed; appData patches keep it live. The model is re-invoked only when the *situation* changes, not every tick.
- **Goal 2, instant intent → UI with Jev (milestone 5).** TypeSafe's Jev (System One models: fast typed judgments) classifies intent in milliseconds; a fast path can pick a composite and fill slots almost instantly while a larger model composes richer UI. Think of it as a two-tier compiler front-end: cheap model decides *what kind* of UI, big model writes the DIL, or Jev's typed output fills a composite directly with no DIL at all. (Use the `typesafe:typesafe-ai` skill when designing this.)
- **Voice (milestone 3).** A LiveKit voice agent speaks while the screen renders generated UI from the same answer. Speak `fallbackMarkdown`-like text (or a separate spoken channel), show the DIL UI. Ops can travel over a LiveKit data channel / RPC to any participant's screen; the runtime can live on the agent side and only ops cross the network. The user's taps come back as invokes or `issueNewTurn` into the agent's conversation. This is the most LiveKit-native application: multimodal agents whose screen output is generated, on-brand, and interactive.
- **Transitions (milestone 6).** Op stream is a natural animation driver: CREATE = enter, REMOVE = exit, SET = tween. Needs keyed reconciliation.

Broader applications (to reason by analogy):
- Support/sales agents that render plan pickers, quotes, configuration forms in-conversation.
- Internal tools: "show me failing rooms in us-east by error type" → a table + chart + filter, built on demand, discarded after.
- Onboarding: the agent builds the exact settings form the user needs, pre-filled.
- Docs/explainers that become calculators (pricing, capacity, latency budgets).
- Generated UI inside other surfaces: Slack, email (fallback), mobile (native renderer over ops), embedded widgets.
- Agent-to-agent: one agent emits DIL, another consumes the op stream or the state as structured output.

---

## 11. How to build a new system in this family (recipe)

1. **Catalog first.** List components with token-valued props, docs, one example each. Decide kinds (primitive/composite/server). Write the gap test against your real design-system source.
2. **Renderer.** `apply(ops)` over a node map + a type→component map that calls `sanitize()` on every prop. Text nodes, inline vs block. Handlers call `onInvoke(fnId, args)`.
3. **Runtime + sandbox.** Reuse `runtime.js`/`worker.js`/`host.js` as-is unless you need server-side execution (then run the runtime in Node/Deno isolate and stream ops).
4. **Compiler.** Reuse `compile.js`; extend grammar only with tests for full and every-prefix input.
5. **Prompt generator.** From the catalog. Include composites' sources and 2–3 full examples. State the rules the compiler enforces and the `<compiler_notes>` protocol.
6. **Wire the stream.** Per reply: accumulate text, throttle recompile to rAF, send program only on structural change else constants, apply ops. Record frames.
7. **Feedback loop.** Diagnostics → next-turn notes.
8. **Data.** Add server components and model data bindings when the answer needs real data; patch appData.
9. **Fallback.** Wire `fallbackMarkdown` into any non-visual channel.
10. **Observe.** Inspector + replay before tuning prompts. Most "the model is bad at UI" problems are actually catalog doc problems visible in the notes.

Commands: `pnpm dev` (port 5199; `/chat.html`, `/gallery.html`, `/` playground), `pnpm test`, `pnpm build:artifact`, `pnpm build:artifact-chat`, `pnpm sync:bytes`, `pnpm sync:cloud-charts`. Restart dev after dependency, `vite.config.js` or `server/` changes.

---

## 12. Open questions / known gaps

- Keyed reconciliation (lists, transitions).
- Incremental parsing for long answers.
- Whether/how to feed runtime state back to the model on follow-ups.
- Real tool use + model data bindings + server components end to end (milestone 4).
- Op/size/invoke budgets; cross-origin isolation for untrusted deployment.
- Where the runtime lives in a voice deployment (agent-side runtime streaming ops over LiveKit vs client-side runtime receiving DIL).
- Accessibility of generated layouts beyond what Bytes components give individually (heading order, focus order after REMOVE/CREATE).

---

## 13. ChatGPT details beyond what this repo implements (from the article)

- ~70 native components registered, 39 seen in captures (`title, text, bold, box, slider, icon, button, form, caption, AppBlock`, plus charts, maps, tables, product cards, checkboxes). Props on a 4px token scale; some props accept raw CSS but it's discouraged. Unnamed "breakpoint hooks" exist.
- OpenAI-written composites (image, product) ship prebuilt; the model used them and never defined new ones. Same as our `StatTile`/`PlanCard` policy.
- Server-resolved components: `AsyncImage{query, aspectRatio, maxWidth}`, `AsyncImageGroup`, `Entity`, `Cite`; resolved ~1–2 s after the tag closes and patched into appData (result keyed by UUID: `{componentName, state:{is_loading, images:[{content_url, url}]}}`). Our `AsyncImage` uses sequential ids instead.
- Data bindings: tool results get ids like `turn448791product0`; model references `title`, `displayed_price`, `merchant`. Counterexample observed: weather numbers from web search were typed by the model, not bound. Binding is opt-in per tool, and unbound numbers are a hallucination surface.
- **AppBlock escape hatch:** `<AppBlock title icon variant app_block_id>` wraps self-contained HTML/CSS/JS. The compiler leaves a placeholder (`__chatgptClientDefinedWidget`); the client reads the source from raw text and renders it in nested iframes on a separate domain ("Skybridge" host, inner frame `allow-scripts allow-same-origin`), injecting Tailwind base and theme vars (`--viz-text`, `--viz-panel`, `--viz-accent`), auto-sized. Own JS state, no calls back, lost on reload. Article framing: "declarative generative UI with an open-ended escape hatch". This repo has no escape hatch; if one is added, it should be one catalog component (`generatedView`) rendered in a cross-origin iframe, not a loosening of the catalog.
- Motion: text fades in over 0.7 s, rows and grid items slide over 0.42 s, charts draw over 1.8 s, container heights transition. Useful targets for milestone 6.
- Documented weaknesses (avoid repeating them):
  - state resets on reload (values are posted to an unnamed view-state endpoint but not restored);
  - follow-ups regenerate the whole UI;
  - resent code dominates bandwidth;
  - one click produced 158 ops with only 4 real changes, so diff precision matters;
  - logic errors are silent (a metric switch turned $6,930 into $256,410);
  - diagnostics don't reach the model;
  - image search mismatches;
  - fixed column counts and pixel widths.

---

## 14. Landscape: the same problem, other answers

Vocabulary from OpenUI/Thesys: "Interface Inference Language" (IIL) means any of DIL, OpenUI Lang, A2UI or json-render. Two independent axes:
- **Transport:** AG-UI for your own frontend, MCP Apps for third-party hosts.
- **Generation style:**
  - static: a tool call picks a registered component;
  - declarative: a DSL or JSON spec over a catalog;
  - open-ended: sandboxed HTML.

Declarative is the production default. The recommended hybrid is a declarative catalog plus one sandboxed open-ended component, which is ChatGPT's design. Caveat: most comparative numbers come from Thesys, who sell OpenUI.

| System | Wire format | Streaming | Catalog | State and round trip | Notes |
|---|---|---|---|---|---|
| **ChatGPT DIL** | Markdown + JSX-like tags + JS, compiled server-side to a JS program + constants | full recompile ~290 ms, JSON-patch SSE | ~70 native + DIL composites | keyed `useState` in worker; `issueNewTurn` only | §2, §13 |
| **OpenUI Lang** (Thesys, MIT, `@openuidev/*`) | one statement per line: `id = Component(posArgs)`, `root` first, forward refs, last definition wins | incremental: cache statements ending at a depth-0 newline, auto-close only the tail, O(N) | Zod schemas → prompt via CLI | `$var` state, `@Set/@Reset/@Run/@ToAssistant/@OpenUrl`, `Query/Mutation` statements re-run on `$var` change against the tool layer with no model call | closest relative of DIL; edits by re-declaring changed lines (~80 vs ~400 tokens) |
| **Google A2UI** v0.9/1.0 (Apache 2.0) | JSONL messages `createSurface / updateComponents / updateDataModel / deleteSurface`; flat adjacency list `{id, component, children:[ids]}` | upsert components; nothing renders until `root` exists | JSON Schema catalog by URI; v1.0 adds `instructions`, `allowedParents/Children` | two-way bound inputs to a local data model; `action{name, context}`; catalog-named client functions (`formatCurrency`, `regex`, `and`…), never code; `VALIDATION_FAILED` feedback | large prompts (~12.6k tokens); blank screens when `root` never arrives |
| **json-render** (Vercel Labs) | `{root, elements:{id:{type, props, children}}}` built from JSONL RFC 6902 patches | append patch ops | `defineCatalog` (zod) → `catalog.prompt()` | `$state`, `$bindState`, `$item`, `on.press`… | broadest renderers (RN, email, PDF, Ink, Remotion); dangling ids were 929/959 failures |
| **Vercel AI SDK UI** | tool calls; `message.parts` of type `tool-<name>` | tool-input streaming states | your React components | `useChat` | static style; RSC `streamUI` is experimental, not recommended |
| **MCP Apps** (SEP-1865, stable 2026-01-26; OpenAI Apps SDK builds on it) | `ui://` resource, `text/html;profile=mcp-app`, whole HTML document | only `tool-input-partial` (best effort) | n/a (arbitrary HTML), host CSS variables | JSON-RPC over postMessage: `tools/call`, `ui/message`, `ui/update-model-context`; `structuredContent` for UI only | open-ended; separate-origin sandbox proxy; no design-system inheritance |
| **AG-UI** (CopilotKit) | event protocol: run, text, tool-call, `StateSnapshot/StateDelta` (RFC 6902), `Activity*`, `Custom` | SSE/WS | none (carries A2UI, MCP Apps, custom) | bidirectional agent↔app | transport layer, not a UI language |
| **Hashbrown** | streamed JSON from `exposeComponent` schemas (Skillet) | suffix-only JSON parser session | component + typed props, `children` allowlist | `useUiChat` | prompt advice: say when to use *and when not to*; put constraints in schemas, not sample answers |
| **llm-ui** | Markdown with custom block matchers | throttled; partial-block matchers | blocks | none | the "markdown + islands" approach |
| **Google Generative UI** (research, Gemini 3) | raw HTML/CSS/JS + post-processors | none useful (can take a minute or more) | none | n/a | open-ended pole; raters rated it near expert-made sites when speed was ignored |

OpenUI benchmark (6 models × 46 prompts × 4 runs, 70-component catalog, vendor-run):

| Format | Structural validity | Prompt tokens | Output tokens per screen | Blank runs |
|---|---|---|---|---|
| OpenUI Lang | 96.5% | 5,031 | 1,362 | 1 |
| A2UI | 95.7% | 12,610 | 2,823 | 35–37 |
| json-render | 80.2% | 7,651 | 3,258 | 4 |

Token totals across 7 scenarios: OpenUI Lang 4.8k, YAML 9.1k, C1 JSON 9.9k, json-render 10.2k. That is about 2x overall, and "67% fewer" is the best single case.

Their conclusions:
- Reliability is roughly format-agnostic.
- Line-level structure keeps errors local and repairable.
- Flat-id formats fail on reference graphs and missing roots.

Production first-pass failure families:
- no valid root: 44%
- reference-graph errors: 36%
- enum/type/arg errors: 16%
- truncation: 4%

Patterns every serious system converged on. These are good defaults when unsure:
1. A constrained vocabulary from a catalog, with the prompt generated from it.
2. Streaming-first syntax where any prefix renders.
3. Data by reference: tool and query results are bound, never retyped.
4. Local state with stable identity; events handled with no model call.
5. Exactly one explicit "send to model" action, plus optional model-context sync.
6. Validation errors fed back, with optional line-local repair.
7. A text fallback.
8. At most one sandboxed open-ended component.

Where DIL differs from its closest peers:
- **vs OpenUI Lang:**
  - DIL has real JS expressions and closures, so it is more expressive but needs a code sandbox.
  - OpenUI evaluates a restricted function set (`@Count`, `@Filter`), which is safer with no sandbox, but less expressive.
- **vs A2UI:**
  - A2UI sends no code at all: logic is catalog-named functions and data paths.
  - If a deployment can't run a code sandbox (e.g. a native client without a JS engine), A2UI-style data binding is the fallback design.

Ideas worth borrowing into this repo, in rough value order:
1. **Incremental parse (OpenUI):** cache closed top-level nodes, reparse only the tail.
2. **Query statements:** the model declares a data query bound to state, and the host re-runs it when the state changes, with no model call. This is the missing piece for live LiveKit dashboards (milestone 4) next to appData patching.
3. **Model-context sync:** A2UI `sendDataModel` / MCP `ui/update-model-context`, so follow-ups can see the state.
4. **Line-local repair model** on diagnostics, before the user sees the result.
5. **Patch-style edits:** re-declare only changed parts, instead of regenerating the whole UI on follow-ups.
6. **Catalog `allowedChildren/allowedParents`** (A2UI v1.0): enforce `accordion > accordionItem` in the compiler, not only in docs.

Sources:
- https://www.openui.com/blog/how-chatgpt-intelligent-ui-works
- https://www.openui.com/docs/openui-lang/specification
- https://www.openui.com/blog/rust-wasm-parser
- https://www.openui.com/blog/stop-making-ai-write-json
- https://www.openui.com/blog/generative-ui-benchmark
- https://www.openui.com/blog/intelligent-ui-needs-a-new-html
- https://www.openui.com/blog/state-of-generative-ui-report
- https://www.openui.com/blog/the-llm-is-not-your-query-engine
- https://a2ui.org/specification/v0.9-a2ui/
- https://a2ui.org/specification/v1.0-evolution-guide/
- https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx
- https://developers.openai.com/apps-sdk/build/chatgpt-ui
- https://docs.ag-ui.com/concepts/events
- https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces
- https://json-render.dev/docs/streaming
- https://hashbrown.dev/docs/react/concept/components
- https://github.com/llm-ui-kit/llm-ui
- https://research.google/blog/generative-ui-a-rich-custom-visual-interactive-user-experience-for-any-prompt/

All of these were fetched through a summarizing reader on 2026-10-21. Check exact identifiers at the source before code depends on them.
