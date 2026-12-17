import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * Why? tailwind-merge misclassifies custom `text-*` utilities as font-size or color conflicts.
 * `text-xxs` needs registering as a font-size so it merges correctly against other sizes.
 * `text-mono-caps` and `text-group-header` are standalone utilities — registering them in their own
 * group prevents tailwind-merge from stripping them when other `text-*` classes are present.
 *
 * `dialog-close-button` sets `position: absolute` and `rounded-sm` via `@apply`, but as a custom
 * utility it's otherwise invisible to tailwind-merge — when combined with a component that already
 * carries its own `relative`/`rounded` (e.g. IconButton via `asChild`), tailwind-merge would keep
 * both classes and leave the actual winner up to unpredictable CSS source order. Registering it
 * against `position`/`rounded` makes tailwind-merge drop the earlier conflicting class instead.
 */
const customTwMerge = extendTailwindMerge<'lk-typography' | 'lk-dialog-close-button'>({
  extend: {
    classGroups: {
      'font-size': [{ text: ['xxs'] }],
      'lk-typography': ['text-mono-caps', 'text-group-header'],
      'lk-dialog-close-button': ['dialog-close-button'],
    },
    conflictingClassGroups: {
      // these set font-family via `@apply font-mono`, so last one wins over font-sans/font-mono
      'lk-typography': ['font-family'],
      'font-family': ['lk-typography'],
      'lk-dialog-close-button': ['position', 'rounded'],
      position: ['lk-dialog-close-button'],
      rounded: ['lk-dialog-close-button'],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return customTwMerge(clsx(inputs));
}
