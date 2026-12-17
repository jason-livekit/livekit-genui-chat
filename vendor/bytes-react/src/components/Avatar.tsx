import * as React from 'react';

import { cn } from '../lib/utils';
import { People2Icon } from '../../gen/icons';

type AvatarUser = { name?: string | null; email?: string | null };

export const AVATAR_COLOR_SCHEME_NAMES = [
  'cyan',
  'purple',
  'blue',
  'green',
  'violet',
  'yellow',
  'amber',
  'orange',
  'red',
] as const;

export type AvatarColorScheme = (typeof AVATAR_COLOR_SCHEME_NAMES)[number];

export const AVATAR_COLOR_SCHEME_COUNT = AVATAR_COLOR_SCHEME_NAMES.length;

const AVATAR_SCHEMES: Record<AvatarColorScheme, string> = {
  cyan: 'bg-cyan-400',
  purple: 'bg-purple-300',
  blue: 'bg-blue-300',
  green: 'bg-green-300',
  violet: 'bg-violet-400',
  yellow: 'bg-yellow-400',
  amber: 'bg-amber-400',
  orange: 'bg-orange-500',
  red: 'bg-red-500',
};

export function getAvatarClasses(scheme: AvatarColorScheme): string {
  return AVATAR_SCHEMES[scheme];
}

type AvatarProps = {
  user?: AvatarUser;
  size?: 'sm' | 'md' | 'lg';
  /** Overrides the color scheme derived from `user.email`. Pass when the scheme is stored externally (e.g. user preferences). */
  colorScheme?: AvatarColorScheme;
  className?: string;
};

const DIMENSIONS: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'size-5 min-w-5 min-h-5 rounded',
  md: 'size-7 min-w-7 min-h-7 rounded-sm',
  lg: 'size-11 min-w-11 min-h-11 rounded-lg',
};

const FONT_SIZES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'text-xs',
  md: 'text-lg',
  lg: 'text-2xl',
};

export function Avatar(props: AvatarProps): React.ReactElement {
  const { user, size = 'md', colorScheme = 'cyan', className } = props;
  const initial = user ? (user.name?.[0] ?? user.email?.[0])?.toUpperCase() : undefined;

  return (
    <div
      className={cn(
        DIMENSIONS[size],
        FONT_SIZES[size],
        getAvatarClasses(colorScheme),
        'text-black grid place-items-center font-mono',
        className,
      )}
    >
      {initial ?? <People2Icon width="1em" height="1em" />}
    </div>
  );
}
