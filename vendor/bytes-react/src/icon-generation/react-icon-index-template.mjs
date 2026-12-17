import path from 'node:path';

/*
 * Generates the index.ts barrel for a single svgr output folder: one
 * `export { default as Basename } from './Basename'` line per generated file.
 *
 * Used as svgr's `indexTemplate` hook (see svgr-config.mjs) and invoked once per svgr
 * run (custom/, integration-logos/, and gen/icons/), so each folder gets its
 * own barrel.
 *
 * It only sees filenames, so it can't express aliases; gen-icons-index.ts runs
 * afterward and overwrites gen/icons/index.ts with the real public entry point.
 */
function indexTemplate(files) {
  return files
    .map(({ path: file }) => {
      const basename = path.basename(file, path.extname(file));
      return `export { default as ${basename} } from './${basename}';`;
    })
    .join('\n');
}

export default indexTemplate;
