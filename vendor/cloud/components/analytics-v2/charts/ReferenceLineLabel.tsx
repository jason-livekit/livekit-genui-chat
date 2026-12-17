'use client';

import { useCallback, useRef, useState } from 'react';
import { cn, TextTooltip } from '@repo/bytes-react';

/**
 * Ceiling for the reference line's name. The name is rendered outside the plot area, so every pixel
 * it takes is a pixel the chart loses — past this it truncates and reveals the rest on hover
 * instead of squeezing the data.
 */
export const MAX_REFERENCE_LABEL_WIDTH_PX = 96;

export interface ReferenceLineLayout {
  y: number;
  labelWidth: number;
  /** Space between the plot's right edge and the canvas's, where the line ends. */
  rightInset: number;
}

/**
 * Receives the reference line's laid-out position from the chart plugin and holds it in state for
 * the DOM label. Deduped, because layout runs on every chart update, and deferred out of the
 * render pass the plugin hook fires inside.
 */
export function useReferenceLineLayout(): {
  layout: ReferenceLineLayout | undefined;
  onLayout: (layout: ReferenceLineLayout | undefined) => void;
} {
  const [layout, setLayout] = useState<ReferenceLineLayout | undefined>(undefined);
  const lastRef = useRef<string>('');

  const onLayout = useCallback((next: ReferenceLineLayout | undefined) => {
    const serialized = JSON.stringify(next ?? null);
    if (serialized === lastRef.current) return;
    lastRef.current = serialized;
    requestAnimationFrame(() => setLayout(next));
  }, []);

  return { layout, onLayout };
}

/** Where the name sits: past the line's right end (`end`), or on top of the line there (`above`). */
export type ReferenceLabelPosition = 'end' | 'above';

/**
 * The reference line's name at the right edge of its container: centered on the line just past its
 * end, or resting on top of the line. DOM rather than canvas so it can truncate and carry a
 * tooltip, and so a scrolling chart can't carry it out of view.
 */
export function ReferenceLineLabel(props: {
  label: string;
  color: string;
  layout: ReferenceLineLayout | undefined;
  position?: ReferenceLabelPosition;
}): React.JSX.Element | null {
  if (props.layout === undefined || props.label === '') return null;

  const truncated = props.layout.labelWidth > MAX_REFERENCE_LABEL_WIDTH_PX;

  return (
    <TextTooltip text={props.label} disabled={!truncated} shouldOpenOnFocus side="top">
      <span
        className={cn(
          'absolute right-0 truncate font-mono text-[11px] leading-none',
          props.position === 'above' ? '-translate-y-full pb-1' : 'bg-bg1 -translate-y-1/2 pl-1.5',
        )}
        style={{
          top: props.layout.y,
          // Above the line, the name ends where the line does rather than at the container's edge.
          right: props.position === 'above' ? props.layout.rightInset : undefined,
          color: props.color,
          maxWidth: MAX_REFERENCE_LABEL_WIDTH_PX,
        }}
        // Only the truncated name hides text worth reaching; the full one is already readable.
        tabIndex={truncated ? 0 : undefined}
      >
        {props.label}
      </span>
    </TextTooltip>
  );
}
