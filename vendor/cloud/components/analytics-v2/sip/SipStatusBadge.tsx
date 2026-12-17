import { buttonVariants, CircleQuestionmarkIcon } from '@repo/bytes-react';
import { cva } from 'class-variance-authority';

import { Chip, type ChipProps } from '@/components/Chip';

type SipStatusBadgeProps = {
  /** Expects a string in the format `STATUS_CODE STATUS_TEXT` */
  formattedStr: string;
};

export const sipStatusBadgeVariants = cva([buttonVariants(), 'text-mono-caps'], {
  variants: {
    variant: {
      secondary:
        // icon overrides
        '[&>svg]:text-fg4 hover:[&>svg]:text-fg1 focus:[&>svg]:text-fg1',
      destructive: [
        'border-separatorSerious1 bg-bgSerious1 text-fgSerious1',
        'hover:border-separatorSerious2 hover:bg-bgSerious2 hover:text-fgSerious1 focus-visible:ring-fgSerious1 active:bg-bgSerious2',
        // icon overrides
        '[&>svg]:text-fgSerious2 [&>svg]:hover:text-fgSerious1 [&>svg]:focus:text-fgSerious1',
      ],
    },
  },
});

/**
 * Displays a badge with a status code and text.
 *
 * @see {@link https://en.wikipedia.org/wiki/List_of_SIP_response_codes | SIP response codes on Wikipedia}
 */
export function SipStatusBadge(props: SipStatusBadgeProps) {
  const parts = props.formattedStr.split(' ');
  const statusCode = parts[0];
  const statusText = parts.slice(1).join(' ');

  const codeNumber = Number(statusCode);

  if (isNaN(codeNumber) || codeNumber < 100 || codeNumber > 608) {
    return <span className="text-fg3 text-sm">{props.formattedStr}</span>;
  }

  const chipVariant: ChipProps['variant'] = codeNumber >= 400 ? 'error' : 'default';

  const TooltipContent = (() => {
    return (
      <div className="flex flex-col gap-1 text-xs">
        <p className="text-fg3">{statusCode}</p>
        <p className="text-fg1 font-mono">{statusText}</p>
      </div>
    );
  })();

  return (
    <Chip variant={chipVariant} tooltip={TooltipContent}>
      <span className="text-mono-caps font-bold">{statusCode}</span>
      <CircleQuestionmarkIcon className="size-3 shrink-0 opacity-80 group-hover:opacity-100" />
    </Chip>
  );
}
