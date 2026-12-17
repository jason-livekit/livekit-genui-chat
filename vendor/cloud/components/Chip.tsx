import { cn, PopoverContent, ToggleTip } from '@repo/bytes-react';
import { cva, type VariantProps } from 'class-variance-authority';

export const chipVariants = cva(
  [
    'bg-bg2 group inline-flex w-fit max-w-full items-center gap-1 truncate rounded border px-1.5 py-1 text-xs transition-colors select-none',
  ],
  {
    variants: {
      variant: {
        default: 'border-separator1 bg-bg2 text-fg2',
        warning: 'border-separatorModerate bg-bgModerate1 text-fgModerate',
        error: 'border-separatorSerious1 bg-bgSerious1 text-fgSerious1',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface ChipProps extends React.PropsWithChildren<VariantProps<typeof chipVariants>> {
  className?: string;
  tooltip?: React.ReactNode;
  tooltipPosition?: Parameters<typeof PopoverContent>[0]['side'];
}

export function Chip({ variant, tooltip, tooltipPosition, className, ...props }: ChipProps) {
  if (tooltip) {
    const trigger = (
      <button
        type="button"
        {...props}
        className={cn(chipVariants({ variant: variant }), className)}
      />
    );

    return (
      <ToggleTip trigger={trigger} tooltipSide={tooltipPosition}>
        {tooltip}
      </ToggleTip>
    );
  }

  return <div {...props} className={cn(chipVariants({ variant: variant }), className)} />;
}
