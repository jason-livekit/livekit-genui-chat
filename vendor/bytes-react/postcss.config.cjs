module.exports = {
  plugins: {
    // Must run before @tailwindcss/postcss so custom selectors are already expanded to plain
    // CSS by the time Tailwind processes `@apply` and the rest of the stylesheet.
    'postcss-custom-selectors': {},
    '@tailwindcss/postcss': {},
  },
};
