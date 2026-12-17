// Models and effort levels offered in the chat. Shared by the picker (browser)
// and the API route (server), which only accepts ids from these lists.
//
// Per model:
//   fallbacks  send `fallbacks: "default"`: if a safety classifier declines, the API
//              re-runs the request on Anthropic's recommended fallback model.
//   efforts    the effort levels it accepts (all five unless listed; [] = no effort parameter).
//   thinking   'adaptive' (default) or 'budget': Haiku 4.5 only takes a fixed thinking budget.
export const MODELS = [
  { id: 'claude-opus-5-5', label: 'Opus 5.5', fallbacks: true },
  { id: 'claude-fable-5-2', label: 'Fable 5.2', fallbacks: true },
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', fallbacks: true },
  { id: 'claude-haiku-5-5', label: 'Haiku 5.5', fallbacks: false }, // no server-side refusal fallback for Haiku
];

// Under "More models": older models that are still served, in the order Claude's own picker lists them.
export const MORE_MODELS = [
  { id: 'claude-fable-5-1', label: 'Fable 5.1', fallbacks: true },
  { id: 'claude-haiku-4-5', label: 'Haiku 4.5', fallbacks: false, efforts: [], thinking: 'budget' },
  { id: 'claude-sonnet-5', label: 'Sonnet 5', fallbacks: false },
  { id: 'claude-opus-5', label: 'Opus 5', fallbacks: true },
  { id: 'claude-fable-5', label: 'Fable 5', fallbacks: false },
  { id: 'claude-opus-4-8', label: 'Opus 4.8', fallbacks: false },
  { id: 'claude-opus-4-7', label: 'Opus 4.7', fallbacks: false },
  { id: 'claude-opus-4-6', label: 'Opus 4.6', fallbacks: false, efforts: ['low', 'medium', 'high', 'max'] }, // Extra arrived with Opus 4.7
  { id: 'claude-sonnet-4-6', label: 'Sonnet 4.6', fallbacks: false, efforts: ['low', 'medium', 'high', 'max'] },
];

export const EFFORTS = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium', recommended: true },
  { id: 'high', label: 'High' },
  { id: 'xhigh', label: 'Extra' },
  { id: 'max', label: 'Max', warning: '3.5× or more usage' },
];

export const EFFORT_NOTE = 'Higher effort means more thorough responses, but takes longer and uses your limits faster.';

export const DEFAULT_MODEL = 'claude-opus-5-5';
export const DEFAULT_EFFORT = 'medium';

export const findModel = (id) => MODELS.find((m) => m.id === id) ?? MORE_MODELS.find((m) => m.id === id);
export const findEffort = (id) => EFFORTS.find((e) => e.id === id);

// The efforts a model accepts, and the one a request actually runs at: the chosen level,
// or the nearest lower one the model has (Extra runs as High on the 4.6 models). Null: none.
export const effortsFor = (model) => (model?.efforts ? EFFORTS.filter((e) => model.efforts.includes(e.id)) : EFFORTS);
export function effortFor(model, effortId) {
  const allowed = effortsFor(model);
  if (!allowed.length) return null;
  const order = EFFORTS.map((e) => e.id);
  const want = order.indexOf(effortId);
  return [...allowed].reverse().find((e) => order.indexOf(e.id) <= want) ?? allowed[0];
}
