import * as React from 'react';

import { createSquareDotMaskUrl, TILE_SIZE } from '../lib/square-dot-pattern';
import { cn } from '../lib/utils';

const MASK_URL = createSquareDotMaskUrl();
const MASK_SIZE = `${TILE_SIZE}px ${TILE_SIZE}px`;

export function Skeleton({ className, style, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn('dot-matrix-shimmer', className)}
      style={{
        maskImage: MASK_URL,
        WebkitMaskImage: MASK_URL,
        maskSize: MASK_SIZE,
        WebkitMaskSize: MASK_SIZE,
        maskRepeat: 'repeat',
        WebkitMaskRepeat: 'repeat',
        ...style,
      }}
      {...props}
    />
  );
}
