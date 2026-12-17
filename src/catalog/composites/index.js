// Composites are written in DIL by us (not the model), compiled once, and sent
// to the runtime prebuilt. The model only fills their slots.
// (StatTile.dil is no longer one: <StatTile> is now a primitive drawn with the Cloud
// dashboard's own StatTile. The file stays for the chat prompt and tests that read it.)
import PlanCard from './PlanCard.dil?raw';
import { compileDIL } from '../../dil/compile.js';

export const COMPOSITE_SOURCES = { PlanCard };

export function compileComposites() {
  const code = {};
  const problems = [];
  for (const [name, src] of Object.entries(COMPOSITE_SOURCES)) {
    const c = compileDIL(src, { composite: name });
    code[name] = c.code;
    for (const d of [...c.recovery, ...c.diagnostics]) problems.push(`${name}: ${d.code} ${d.note}`);
  }
  return { code, problems };
}
