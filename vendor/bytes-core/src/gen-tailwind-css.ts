import { promises as fs } from 'fs';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';
import chroma from 'chroma-js';

import { rawColors } from './../colors/raw-colors';
import {
  chartColors,
  codeColors,
  semanticColors,
  twoFaceColors,
} from './../colors/two-face-colors';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const targetDirectory = path.join(scriptDir, '../gen/tailwind');

async function genTailwindCssVariables() {
  console.group('Generating Tailwind CSS files for colors.');
  console.log(`📁 Script directory: ${scriptDir}`);
  console.log(`📁 Target directory: ${targetDirectory}`);
  try {
    // Remove the target directory if it exists
    try {
      await fs.rm(targetDirectory, { recursive: true });
    } catch (error) {
      void error;
    }
    // Create the target directory
    await fs.mkdir(targetDirectory, { recursive: true });

    const outputFile = path.join(targetDirectory, `tailwind-colors.css`);
    let lightGrayColors = '';

    const rawColorsVars = Object.entries(rawColors)
      .reduce<[string, string][]>((acc, [colorName, color]) => {
        if (typeof color == 'string') {
          return [...acc, [colorName, color] as [string, string]];
        }
        return [
          ...acc,
          ...Object.entries(color).map(
            ([level, value]) => [`${colorName}-${level}`, value] as [string, string],
          ),
        ];
      }, [])
      .reduce((acc: string, [colorName, color]) => {
        // we have 2 gray color ramps, one for light mode and one for dark mode
        // dark gray will be defined on the root, light gray will be defined in the light mode section
        if (colorName.includes('gray-dark')) {
          const grayColorName = colorName.replace('gray-dark', 'gray');
          return acc + `\n  --lk-color-${grayColorName}: ${colorToOklch(color as string)};`;
        }
        if (colorName.includes('gray-light')) {
          const grayColorName = colorName.replace('gray-light', 'gray');
          lightGrayColors += `\n  --lk-color-${grayColorName}: ${colorToOklch(color as string)};`;
          return acc;
        }
        return acc + `\n  --lk-color-${colorName}: ${colorToOklch(color as string)};`;
      }, '  /* Raw colors */');

    const { lightModeVars, darkModeVars } = Object.entries({
      ...twoFaceColors,
      ...semanticColors,
      ...codeColors,
      ...chartColors,
    }).reduce(
      (acc, [colorName, { light, dark }]) => {
        return {
          lightModeVars: acc.lightModeVars + `\n  --lk-color-${colorName}: ${colorToOklch(light)};`,
          darkModeVars: acc.darkModeVars + `\n  --lk-color-${colorName}: ${colorToOklch(dark)};`,
        };
      },
      {
        // append light gray colors to the light mode section
        lightModeVars: `  /* Colors for light mode */${lightGrayColors}`,
        darkModeVars: '  /* Colors for dark mode */',
      },
    );

    // Generate the story for each icon.
    const fileContent = tailwindCssFileTemplate(rawColorsVars, lightModeVars, darkModeVars);
    await fs.writeFile(outputFile, fileContent, 'utf8');

    console.log(`✅ Generated dark and light colors at ${outputFile}.`);

    // Flatten the hand-written theme CSS and the generated color variables into one file, so
    // tools that read a single file without following `@import` still see the full token set.
    const themeCssFile = path.join(scriptDir, '../tailwind/styles.css');
    const flatCssFile = path.join(scriptDir, '../tailwind/styles.flat.css');
    const themeCss = await fs.readFile(themeCssFile, 'utf8');
    await fs.writeFile(flatCssFile, `${fileContent}\n${themeCss}`, 'utf8');

    console.log(`✅ Generated flattened token CSS at ${flatCssFile}.`);
  } catch (error) {
    console.error('❌ An error occurred while generating tailwind.css files.', error);
  }
  console.groupEnd();
}

/** Generates the story template for a given component name. */
function tailwindCssFileTemplate(
  rawColorsCssVariables: string,
  lightModeCssVariables: string,
  darkModeCssVariables: string,
) {
  return `:root {
${rawColorsCssVariables}
}

[data-lk-theme="light"] {
${lightModeCssVariables}
}

[data-lk-theme="dark"] {
${darkModeCssVariables}
}
`;
}

function colorToOklch(color: string) {
  const oklch = chroma(color).oklch();
  const l = isNaN(oklch[0]) ? 0 : oklch[0];
  const c = isNaN(oklch[1]) ? 0 : oklch[1];
  const h = isNaN(oklch[2]) ? 0 : oklch[2];
  return `${l.toFixed(3)} ${c.toFixed(3)} ${h.toFixed(2)}`;
}

genTailwindCssVariables();
