'use client';

import * as React from 'react';
import { type VariantProps } from 'class-variance-authority';
import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui';

import { cn } from '../lib/utils';
import { toggleVariants } from './Toggle';

type ToggleGroupContextValue = VariantProps<typeof toggleVariants> & {
  orientation?: 'horizontal' | 'vertical';
};

/**
 * Carries `variant`, `size`, and `orientation` from the group to its items so callers set them
 * once on the group rather than repeating them on every item.
 */
const ToggleGroupContext = React.createContext<ToggleGroupContextValue>({});

export type ToggleGroupProps = (
  | ToggleGroupPrimitive.ToggleGroupSingleProps
  | ToggleGroupPrimitive.ToggleGroupMultipleProps
) &
  VariantProps<typeof toggleVariants>;

/**
 * A set of toggles sharing one selection. `type="single"` behaves like a segmented control;
 * `type="multiple"` behaves like a formatting toolbar.
 *
 * Items are joined into one control — rounded only at the ends, with adjacent borders collapsed —
 * so the group reads as a single unit, matching Tabs' `segmented` variant.
 *
 * Arrow keys move between items via Radix's roving focus, so the group is one tab stop. Set
 * `orientation="vertical"` to stack it and switch the arrow keys accordingly.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/toggle-group}
 */
const ToggleGroup = React.forwardRef<HTMLDivElement, ToggleGroupProps>((props, ref) => {
  const { variant, size, className, children } = props;
  const orientation = props.orientation ?? 'horizontal';

  const context = React.useMemo(
    () => ({ variant, size, orientation }),
    [variant, size, orientation],
  );

  const rootClassName = cn(
    'flex w-fit',
    orientation === 'vertical' ? 'flex-col items-stretch' : 'items-center',
    className,
  );

  // `type` discriminates the props union, so the two branches are narrowed separately. They are
  // otherwise identical — this is what lets the spread typecheck without a cast.
  if (props.type === 'single') {
    const { variant: _variant, size: _size, className: _className, ...rootProps } = props;
    return (
      <ToggleGroupPrimitive.Root
        ref={ref}
        data-slot="toggle-group"
        data-variant={variant ?? 'ghost'}
        {...rootProps}
        orientation={orientation}
        className={rootClassName}
      >
        <ToggleGroupContext.Provider value={context}>{children}</ToggleGroupContext.Provider>
      </ToggleGroupPrimitive.Root>
    );
  }

  const { variant: _variant, size: _size, className: _className, ...rootProps } = props;
  return (
    <ToggleGroupPrimitive.Root
      ref={ref}
      data-slot="toggle-group"
      data-variant={variant ?? 'ghost'}
      {...rootProps}
      orientation={orientation}
      className={rootClassName}
    >
      <ToggleGroupContext.Provider value={context}>{children}</ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  );
});
ToggleGroup.displayName = 'ToggleGroup';

export interface ToggleGroupItemProps
  extends
    React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Item>,
    VariantProps<typeof toggleVariants> {
  /** Icon shown while the item is off. Use the outlined glyph from `central-line`. */
  icon?: React.ReactNode;
  /** Icon shown while the item is pressed. Use the filled `central-solid` twin of `icon`. */
  pressedIcon?: React.ReactNode;
}

/**
 * One toggle within a `ToggleGroup`. `variant` and `size` fall back to the group's, so set them on
 * the group unless a single item needs to differ.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/toggle-group#item}
 */
const ToggleGroupItem = React.forwardRef<
  React.ComponentRef<typeof ToggleGroupPrimitive.Item>,
  ToggleGroupItemProps
>(({ className, variant, size, icon, pressedIcon, children, ...props }, ref) => {
  const context = React.useContext(ToggleGroupContext);
  const resolvedVariant = variant ?? context.variant ?? 'ghost';
  const resolvedSize = size ?? context.size ?? 'sm';
  const isVertical = context.orientation === 'vertical';

  return (
    <ToggleGroupPrimitive.Item
      ref={ref}
      data-slot="toggle-group-item"
      className={cn(
        toggleVariants({ variant: resolvedVariant, size: resolvedSize }),
        // Only the ends of the group are rounded; the pressed and focused item lifts above its
        // neighbours so its accent edge and focus ring aren't clipped by the overlap.
        'rounded-none focus-visible:z-10 data-[state=on]:z-10',
        isVertical ? 'first:rounded-t last:rounded-b' : 'first:rounded-l last:rounded-r',
        // Collapse the shared border between adjacent items so it renders as one hairline.
        resolvedVariant === 'outline' && (isVertical ? '-mt-px first:mt-0' : '-ml-px first:ml-0'),
        className,
      )}
      {...props}
    >
      {icon && (
        <span
          data-slot="toggle-group-item-icon"
          className={cn('contents', pressedIcon && 'group-data-[state=on]:hidden')}
        >
          {icon}
        </span>
      )}
      {pressedIcon && (
        <span
          data-slot="toggle-group-item-icon-pressed"
          className="hidden group-data-[state=on]:contents"
        >
          {pressedIcon}
        </span>
      )}
      {children}
    </ToggleGroupPrimitive.Item>
  );
});
ToggleGroupItem.displayName = 'ToggleGroupItem';

export { ToggleGroup, ToggleGroupItem };
