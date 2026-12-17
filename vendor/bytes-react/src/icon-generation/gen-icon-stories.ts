import { promises as fs } from 'fs';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';
import fastGlob from 'fast-glob';

import * as Icons from '../../gen/icons/index';

const __dirname = dirname(fileURLToPath(import.meta.url));
const sourceDirectory = path.join(__dirname, '../../gen/icons');
const targetDirectory = path.join(__dirname, '../../stories/gen/icons');

// Matches the filter Icon.stories.tsx uses to populate its Overview grid — icons already shown
// there don't need a dedicated per-icon story too.
const overviewIconNames = new Set(
  Object.keys(Icons).filter((name) => name.endsWith('Icon') && name !== 'Icon'),
);

async function generateStoriesForReactIcons() {
  console.group('Generating stories for React icons');
  console.log(`📁 Script directory: ${__dirname}`);
  console.log(`📁 Source directory with icons: ${sourceDirectory}`);
  console.log(`📁 Target directory for stories: ${targetDirectory}`);
  try {
    // Retrieve the list of component files in the source directory
    const componentFiles = await fastGlob(`${sourceDirectory}/*.tsx`);

    try {
      const dirExists = await fs
        .access(targetDirectory)
        .then(() => true)
        .catch(() => false);

      if (dirExists) {
        await fs.rm(targetDirectory, { recursive: true });
        console.log(`🗑️ Removed existing target directory: ${targetDirectory}`);
      }
    } catch (error) {
      console.error('❌ An error occurred while checking/removing the target directory:\n', error);
    }

    // Create the target directory
    await fs.mkdir(targetDirectory, { recursive: true });

    // Loop through the all component files, skipping icons already covered by the Overview grid.
    let generatedCount = 0;
    for (const file of componentFiles) {
      const exportName = path.basename(file, '.tsx');
      if (overviewIconNames.has(exportName)) {
        continue;
      }
      const filePath = path.join(targetDirectory, `${exportName}.stories.tsx`);

      // Generate the story for each icon.
      await fs.writeFile(filePath, storyTemplate(exportName), 'utf8');
      generatedCount++;
    }
    console.log(`✅ Generated ${generatedCount} icon stories at ${targetDirectory}`);
  } catch (error) {
    console.error('❌ An error occurred while generating icons stories:', error);
  }
  console.groupEnd();
}

/** Generates the story template for a given component name. */
function storyTemplate(name: string) {
  return `import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import ${name} from '../../../gen/icons/${name}';

const meta: Meta<typeof ${name}> = {
  title: 'Icons/${name}',
  component: ${name},
  args: { width: '3rem', height: '3rem' },
  argTypes: {},
};

export default meta;
type Story = StoryObj<typeof ${name}>;

export const _${name}: Story = {
  args: {},
};
`;
}

generateStoriesForReactIcons();
