import * as React from 'react';
import { Separator as SeparatorPrimitive } from 'radix-ui';

import { cn } from '../lib/utils';

// Consumers' inferred types have to stay portable: the primitive's props type
// lives in a transitive package that downstream tsconfigs can't reference by
// name, so cloud's SidebarSeparator fails ts:check with TS2883 without a name
// declared here. It has to be an interface — an alias is transparent, so the
// compiler still resolves through it to the unnameable original — and an
// interface that only re-exports another type's members is necessarily empty.
interface SeparatorProps
  // eslint-disable-next-line typescript/no-empty-object-type
  extends React.ComponentPropsWithoutRef<typeof SeparatorPrimitive.Root> {}

/** @see {@link https://www.radix-ui.com/primitives/docs/components/separator} */
const Separator = React.forwardRef<
  React.ComponentRef<typeof SeparatorPrimitive.Root>,
  SeparatorProps
>(({ className, ...props }, ref) => (
  <SeparatorPrimitive.Root
    ref={ref}
    decorative
    className={cn(
      'bg-separator1 data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-px',
      className,
    )}
    {...props}
  />
));

export { Separator, type SeparatorProps };
