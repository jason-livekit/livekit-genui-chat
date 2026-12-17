import * as React from 'react';

import { ToggleTip, ToggleTipContent, ToggleTipTrigger, type ToggleTipDelay } from './ToggleTip';

type ContentProps = Pick<React.ComponentProps<typeof ToggleTipContent>, 'side' | 'align'>;

type TextTooltipProps = React.PropsWithChildren<{
  text: string;
  disabled?: boolean;
  /** Whether the tooltip should open on mount — for VR snapshots of the opened state. */
  defaultOpen?: boolean;
  /** See {@link ToggleTip}'s `openDelay`. Omit to inherit the nearest `ToggleTipProvider`. */
  openDelay?: ToggleTipDelay;
  /** See {@link ToggleTip}'s `closeDelay`. */
  closeDelay?: ToggleTipDelay;
  /** See {@link ToggleTip}'s `shouldOpenOnFocus`. */
  shouldOpenOnFocus?: boolean;
  /** See {@link ToggleTip}'s `shouldIgnoreTouchOpen`. */
  shouldIgnoreTouchOpen?: boolean;
}> &
  ContentProps;

/**
 * A simple text tooltip that displays a tooltip on hover, focus, or (via Enter/Space/tap) click.
 * The child elements are the tooltip trigger.
 *
 * @remarks
 * This component is a wrapper around {@link ToggleTip} to make it easier to use and to make the
 * overall use of tooltips more consistent across the codebase.
 * @example
 *
 * ```tsx
 * <TextTooltip text="This is a tooltip">Hover over me</TextTooltip>;
 * ```
 */
export function TextTooltip(props: TextTooltipProps) {
  const { side = 'right', align } = props;
  return (
    <ToggleTip
      disabled={props.disabled}
      defaultOpen={props.defaultOpen}
      openDelay={props.openDelay}
      closeDelay={props.closeDelay}
      shouldOpenOnFocus={props.shouldOpenOnFocus}
      shouldIgnoreTouchOpen={props.shouldIgnoreTouchOpen}
      tooltipSide={side}
      tooltipAlign={align}
    >
      <ToggleTipTrigger asChild>{props.children}</ToggleTipTrigger>
      <ToggleTipContent side={side} align={align}>
        {props.text}
      </ToggleTipContent>
    </ToggleTip>
  );
}
