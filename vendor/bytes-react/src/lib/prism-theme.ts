import type { PrismTheme } from 'prism-react-renderer';

/**
 * Shared prism-react-renderer theme for LiveKit syntax highlighting. Token
 * types map to the `code*` design tokens, which resolve via the
 * `data-lk-theme` attribute and auto-swap between light and dark.
 */
export const prismTheme: PrismTheme = {
  plain: {
    background: 'transparent',
    color: 'oklch(var(--lk-color-fg0))',
  },

  styles: [
    {
      types: ['comment', 'block-comment', 'prolog', 'doctype', 'cdata'],
      style: {
        color: 'oklch(var(--lk-color-fg4))',
      },
    },
    {
      types: ['punctuation'],
      style: {
        color: 'oklch(var(--lk-color-fg2))',
      },
    },
    {
      types: ['class-name'],
      style: {
        color: 'oklch(var(--lk-color-codeGreen))',
      },
    },
    {
      types: ['maybe-class-name'],
      style: {
        color: 'oklch(var(--lk-color-codeGreen))',
      },
    },
    {
      types: ['namespace', 'unit', 'hexcode'],
      style: {
        color: 'oklch(var(--lk-color-codePurple2))',
      },
    },
    {
      types: ['atrule', 'attr-value', 'keyword'],
      style: {
        color: 'oklch(var(--lk-color-codeAccent))',
      },
    },
    {
      types: ['function', 'method'],
      style: {
        color: 'oklch(var(--lk-color-codePurple))',
      },
    },
    {
      types: ['regex', 'important', 'variable'],
      style: {
        color: 'oklch(var(--lk-color-codeAmber))',
      },
    },
    {
      types: ['important', 'bold'],
      style: {
        fontWeight: 'bold',
      },
    },
    {
      types: ['italic'],
      style: {
        fontStyle: 'italic',
      },
    },
    {
      types: ['entity'],
      style: {
        cursor: 'help',
        color: 'oklch(var(--lk-color-fg4))',
      },
    },
    {
      types: ['tag', 'boolean', 'number', 'constant', 'symbol', 'deleted'],
      style: {
        color: 'oklch(var(--lk-color-codeAccent2))',
      },
    },
    {
      types: ['selector', 'attr-name', 'builtin', 'inserted'],
      style: {
        color: 'oklch(var(--lk-color-codeAccent))',
      },
    },
    {
      types: ['string', 'char'],
      style: {
        color: 'oklch(var(--lk-color-codePurple2))',
      },
    },
    {
      types: ['operator', 'entity', 'url'],
      style: {
        color: 'oklch(var(--lk-color-fg3))',
        background: 'transparent',
      },
    },
  ],
};
