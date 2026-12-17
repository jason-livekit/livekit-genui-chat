import { Pattern } from '@visx/pattern';

import { useTheme } from '../lib/theme';
import { DOT_OPACITY, DOT_SIZE, TILE_SIZE } from '../lib/square-dot-pattern';

type SquareDotsPatternProps = {
  id: string;
  fill: string;
};

// To use SquareDotsPattern and GradientMask together in, say, a polygon, do something like:
// <svg>
//   <SquareDotsPattern id="squaredots" fill="red" />
//   <GradientMask id="gradientmask" />
//   <polygon points={...} fill="url(#squaredots)" mask="url(#gradientmask)" />
//  </svg>

export const SquareDotsPattern = ({ id, fill }: SquareDotsPatternProps) => {
  const { resolvedTheme } = useTheme();
  const opacity = resolvedTheme === 'light' ? DOT_OPACITY.light : DOT_OPACITY.dark;

  return (
    <Pattern id={id} width={TILE_SIZE} height={TILE_SIZE}>
      <rect width={DOT_SIZE} height={DOT_SIZE} x={0} y={0} style={{ fill }} opacity={opacity} />
    </Pattern>
  );
};

type GradientMaskProps = {
  id: string;
  width: number;
  height: number;
  y?: number;
  bottomOpacity?: number;
};

export const GradientMask = ({
  id,
  width,
  height,
  y = 0,
  bottomOpacity = 0.05,
}: GradientMaskProps) => {
  const linearGradientId = 'gradient-for-' + id;
  return (
    <defs>
      <linearGradient id={linearGradientId} gradientTransform="rotate(90)">
        <stop offset="0" stopColor="white" stopOpacity="1" />
        <stop offset="1" stopColor="white" stopOpacity={bottomOpacity} />
      </linearGradient>
      <mask id={id}>
        <rect x="0" y={y} width={width} height={height} fill={`url(#${linearGradientId})`} />
      </mask>
    </defs>
  );
};
