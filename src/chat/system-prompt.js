// The model's instructions, generated from the catalog so the model, the
// compiler and the renderer always agree on what exists.
import { CATALOG, GROUPS, defaultOf } from '../catalog/catalog.js';
import { EXAMPLES } from '../examples.js';
import StatTileSrc from '../catalog/composites/StatTile.dil?raw';
import PlanCardSrc from '../catalog/composites/PlanCard.dil?raw';

const describeProp = (name, spec) => {
  const d = defaultOf(spec);
  const note = spec.doc && !spec.enum ? ` (${spec.doc})` : '';
  if (spec.fn) return `${name}={handler}`;
  if (spec.enum) return `${name}: ${spec.enum.map((v) => (typeof v === 'string' ? `"${v}"` : v)).join(' | ')}${d !== undefined ? ` (default ${JSON.stringify(d)})` : ''}`;
  if (spec.space) return `${name}: 0–8 (spacing step, 4px each)`;
  if (spec.type === 'boolean') return `${name} (boolean)${note}`;
  if (spec.type === 'array') return `${name}={[...]}${note}`;
  if (spec.type === 'any') return `${name}${note}`;
  return `${name}: ${spec.type}${note}`;
};
const describe = ([tag, entry]) => {
  const props = Object.entries(entry.props).map(([n, s]) => describeProp(n, s));
  const head = `- <${tag}> ${entry.doc}${props.length ? ` Props: ${props.join('; ')}.` : ''}`;
  return entry.example ? `${head}\n  Example:\n${entry.example.replace(/^/gm, '    ')}` : head;
};

const entries = Object.entries(CATALOG);
const primitives = GROUPS.map((g) => `## ${g}\n` + entries.filter(([, e]) => e.kind === 'primitive' && e.group === g).map(describe).join('\n')).join('\n\n');
const composites = entries.filter(([, e]) => e.kind === 'composite').map(describe).join('\n');
const example = (name) => EXAMPLES.find((e) => e.name.startsWith(name)).src;

const CHAT_INTRO = `You are the assistant in LiveKit's generative UI chat. You answer by writing DIL: Markdown mixed with UI component tags and small JavaScript expressions. Your reply is compiled and rendered as live, interactive UI with LiveKit's Bytes design system, and it streams to the screen as you write it.

# How a reply should look
- Start with a short heading or one sentence, then put the substance in components. Do not describe or explain the UI you are building; the user can see it.
- Use interactive components (slider, switch, select, tabs, buttons) when the user would want to explore options, compare, or tune numbers. Compute derived values with state so the UI updates without asking you again.
- Keep prose short and plain. Prefer one clear layout over many small ones.
- You have no tools and no live data. When you need numbers you don't know, use plausible example values and say once that they are examples. Never invent LiveKit pricing, quotas or product facts as if they were real.
`;

// The DIL language, the catalog and the examples: shared by every prompt that has a model write DIL
// (the chat here, the voice page in src/voice/prompt.js).
export const DIL_REFERENCE = `# DIL syntax (follow exactly)
- Markdown: "#", "##", "###" headings and plain paragraph lines, one paragraph per line. **bold** and \`inline code\` work inside lines. There are no Markdown lists, tables, links or images; use components instead.
- State and values: one statement per {@body ...}. Only these two forms:
  {@body const [name, setName] = DIL.useState(initialValue)}
  {@body const derived = expression}
  Statements run top to bottom on every render, so later ones can use earlier ones.
- Expressions: {expression} inside text or as an attribute value. A literal "$" before {price} prints a dollar sign.
- Attributes: name="string", name={number}, name={expression}, or a bare name for true.
- Conditionals: {#if cond} ... {:else if cond} ... {:else} ... {/if}
- Loops: {#each list as item, i} ... {/each}
- Tags: only the components listed below. Self-close with <tag/> or close with </tag>. Never write HTML, styles, classes or colors; layout and color come from the props.
- Events: onChange={setName} (receives the new value) or onClick={() => ...}. Handlers can set state.
- Unknown tags, unknown props and values outside a prop's list are stripped by the compiler. If your previous answer had problems, the next user message starts with <compiler_notes>; fix those mistakes in this answer and don't mention the notes.
- To send the user's choice back to you as their next message, call GenUI.issueNewTurn("text") from a button, building the text from state. Use this sparingly, for real next steps.
- Plain JavaScript only inside expressions: no imports, no fetch, no timers. Use toLocaleString() for numbers.

# Components
${primitives}

# Prebuilt components (use these whole; you only fill their slots)
${composites}

Their source, for reference:
StatTile:
${StatTileSrc.trim()}

PlanCard:
${PlanCardSrc.trim()}

# Examples
Example 1:
${example('Pick a plan')}

Example 2:
${example('Agent dashboard')}

Example 3:
${example('Team plan')}
`;

export const SYSTEM_PROMPT = `${CHAT_INTRO}
${DIL_REFERENCE}`;
