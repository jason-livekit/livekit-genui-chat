import { useCallback } from 'react';
import * as React from 'react';
import {
  Button,
  ChainLink3Icon,
  Checkmark2SmallIcon,
  cn,
  CodeBracketsSolidIcon,
  SquareBehindSquare1Icon,
  ToggleTipContent,
  type ButtonProps,
} from '@repo/bytes-react';

interface CopyToClipboardProps {
  className?: string;
  textToCopy: string | (() => string);
  label?: string;
  /** Tooltip for the icon-only button; a `label` already names the action, so it gets none. */
  promptText?: string;
  icon?: 'squares' | 'chain-link' | 'code';
  disabled?: boolean;
  onCopy?: () => void;
  variant?: ButtonProps['variant'];
  tooltipSide?: React.ComponentProps<typeof ToggleTipContent>['side'];
  tooltipAlign?: React.ComponentProps<typeof ToggleTipContent>['align'];
  /** See {@link ToggleTipContent}'s `shouldRenderInline`. */
  shouldRenderInline?: boolean;
}

export function CopyToClipboard({
  className,
  textToCopy,
  promptText,
  icon = 'squares',
  disabled,
  onCopy = () => {},
  label,
  variant = 'ghost',
  tooltipSide = 'top',
  tooltipAlign,
  shouldRenderInline = false,
}: CopyToClipboardProps) {
  const timeout = React.useRef<number | undefined>(undefined);
  const [copyState, setCopyState] = React.useState<'idle' | 'copied'>('idle');
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();

      const text = typeof textToCopy === 'function' ? textToCopy() : textToCopy;
      navigator.clipboard.writeText(text).then(
        () => {
          if (timeout.current) {
            window.clearTimeout(timeout.current);
          }
          setCopyState('copied');
          timeout.current = window.setTimeout(() => {
            setCopyState('idle');
          }, 1000);
        },
        (err) => {
          console.error(err);
        },
      );
      onCopy();
    },
    [textToCopy, onCopy],
  );

  const Icon =
    icon === 'code'
      ? CodeBracketsSolidIcon
      : icon === 'chain-link'
        ? ChainLink3Icon
        : SquareBehindSquare1Icon;
  return (
    <Button
      aria-label={label ? undefined : 'Copy to clipboard'}
      variant={variant}
      onClick={handleClick}
      data-state={copyState}
      className={cn(
        'data-[state=copied]:bg-bgSuccess1 data-[state=copied]:text-fgSuccess data-[state=copied]:hover:bg-bgSuccess1!',
        'flex px-2 outline-hidden',
        className,
      )}
      disabled={disabled}
      tooltip={label ? undefined : promptText || 'Copy to clipboard'}
      tooltipAlign={tooltipAlign}
      tooltipSide={tooltipSide}
      tooltipShouldRenderInline={shouldRenderInline}
      leftIcon={
        copyState === 'idle' ? <Icon /> : <Checkmark2SmallIcon className="text-fgSuccess" />
      }
    >
      {label && <span>{label}</span>}
    </Button>
  );
}
