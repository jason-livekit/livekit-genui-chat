import { promises as fs } from 'fs';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '../../gen/icons');

// Semantic aliases for custom icons — the underlying asset is custom-drawn (see custom/*.svg),
// not from Central Icons, but is also known/used under this additional name.
const CUSTOM_ALIASES: Record<string, string> = {
  RobotIcon: 'AgentsIcon',
  RobotSolidIcon: 'AgentsSolidIcon',
};

async function main() {
  const filePath = path.join(outDir, 'index.ts');
  const aliasLine = `export { ${Object.entries(CUSTOM_ALIASES)
    .map(([source, alias]) => `${source} as ${alias}`)
    .join(', ')} } from './custom';`;
  const content = `export * from './integration-logos';
export * from './custom';
export * from '../../src/icons/central-line';
export * from '../../src/icons/central-solid';
export { default as LiveKitIcon } from './LiveKitIcon';
${aliasLine}
`;
  await fs.writeFile(filePath, content, 'utf8');
  console.log(`✅ Wrote ${path.relative(process.cwd(), filePath)}`);
}

main();
