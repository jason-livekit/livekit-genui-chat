'use client';

import * as React from 'react';
import { AspectRatio as AspectRatioPrimitive } from 'radix-ui';

/**
 * Constrains content to a custom width-to-height ratio.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/aspect-ratio}
 */
export type AspectRatioProps = React.ComponentPropsWithoutRef<typeof AspectRatioPrimitive.Root>;

const AspectRatio = React.forwardRef<
  React.ComponentRef<typeof AspectRatioPrimitive.Root>,
  AspectRatioProps
>((props, ref) => <AspectRatioPrimitive.Root ref={ref} data-slot="aspect-ratio" {...props} />);
AspectRatio.displayName = 'AspectRatio';

export { AspectRatio };
