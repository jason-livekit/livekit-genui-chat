import indexTemplate from './react-icon-index-template.mjs';
import template from './react-icon-template.mjs';

export default {
  typescript: true,
  outDir: './gen/icons',
  template,
  index: true,
  indexTemplate,
  ref: true,
  dimensions: true,
  svgo: false,
  replaceAttrValues: {
    black: 'currentcolor',
    white: 'currentcolor',
  },
  svgProps: {
    role: 'presentation',
  },
  prettier: false,
};
