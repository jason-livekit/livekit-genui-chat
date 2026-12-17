import * as React from 'react';
import { m } from 'motion/react';

import { cn } from '../lib/utils';

export type EmptyStateGraphicProps = Omit<React.ComponentPropsWithoutRef<'div'>, 'children'> & {
  /** An icon component or custom SVG node. */
  icon?: React.ReactNode;
  /**
   * `2d` renders an icon.
   * `3d` renders an animated isometric 3D box.
   * `3d-accented` is the same as `3d` but with a blue border.
   */
  variant?: '2d' | '3d' | '3d-accented';
  /** Short title rendered below the graphic. */
  headline?: React.ReactNode;
  /** Supporting text rendered below the headline. */
  description?: React.ReactNode;
  /** One or more `<Button>` or `<LinkButton>` elements. Size is forced to `sm`. */
  buttons?: React.ReactElement | React.ReactElement[];
};

export function EmptyStateGraphic({
  className,
  icon,
  variant = '2d',
  headline,
  description,
  buttons,
  ...props
}: EmptyStateGraphicProps) {
  const isLarge = variant === '3d' || variant === '3d-accented';
  const accented = variant === '3d-accented';

  const iconEl = icon ? (
    <div
      className={cn(
        '*:h-full *:w-full',
        isLarge ? 'text-separator2 h-16 w-16' : 'text-fg3 h-8 w-8',
      )}
    >
      {icon}
    </div>
  ) : null;

  const accentColor = accented
    ? 'oklch(var(--lk-color-fgAccentPrimary1))'
    : 'oklch(var(--lk-color-fg4))';

  const customIconEl = isLarge ? (
    <div className="relative inline-flex">
      <svg
        className="transform-iso absolute inset-0 translate-y-4"
        viewBox="0 0 192 192"
        aria-hidden
      >
        <m.rect
          x={1}
          y={1}
          width={190}
          height={190}
          rx={16}
          className="stroke-separator2 fill-none stroke-2"
          strokeDasharray="7 7"
          animate={{ strokeDashoffset: [0, -14] }}
          transition={{ repeat: Infinity, duration: 0.35, ease: 'linear' }}
        />
      </svg>
      <m.div
        animate={{ y: [0, -8, 0] }}
        transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
      >
        <m.div
          className="transform-iso relative mb-4 flex h-28 w-28 items-center justify-center rounded-xl border-2 border-transparent"
          animate={{ '--border-angle': ['0deg', '360deg'] }}
          transition={{ repeat: Infinity, duration: 4, ease: 'linear' }}
          style={{
            boxShadow: [
              '-8px 8px 0 oklch(var(--lk-color-separator2))',
              '-6px 6px 0 oklch(var(--lk-color-separator2))',
              '-4px 4px 0 oklch(var(--lk-color-separator2))',
              '-2px 2px 0 oklch(var(--lk-color-separator2))',
            ].join(','),
            background: [
              `radial-gradient(circle at calc(50% - 60% * sin(var(--border-angle))) calc(50% + 60% * cos(var(--border-angle))), color-mix(in srgb, oklch(var(--lk-color-fg3)) 20%, transparent), transparent 65%) padding-box`,
              `linear-gradient(oklch(var(--lk-color-bg1)), oklch(var(--lk-color-bg1))) padding-box`,
              `conic-gradient(from var(--border-angle), oklch(var(--lk-color-separator2)) 33.33%, ${accentColor} 50%, oklch(var(--lk-color-separator2)) 66.67%) border-box`,
            ].join(','),
          }}
        >
          {iconEl}
        </m.div>
      </m.div>
    </div>
  ) : (
    <div className="m-auto inline-flex">{iconEl}</div>
  );

  return (
    <div className={cn('space-y-2 text-center', className)} {...props}>
      {customIconEl}
      {(headline || description) && (
        <div className="grid justify-center gap-1">
          {headline && (
            <h2
              className={cn('text-fg0 max-w-prose font-semibold', isLarge ? 'text-lg' : 'text-sm')}
            >
              {headline}
            </h2>
          )}
          {description && (
            <div className="text-fg3 max-w-prose text-sm text-pretty">{description}</div>
          )}
        </div>
      )}
      {buttons && (
        <div className="mt-4 flex justify-center gap-2">
          {(Array.isArray(buttons) ? buttons : [buttons]).map((el, i) =>
            React.cloneElement(el as React.ReactElement<{ size?: string }>, { key: i, size: 'sm' }),
          )}
        </div>
      )}
    </div>
  );
}
