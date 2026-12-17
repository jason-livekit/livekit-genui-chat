'use client';

import * as React from 'react';
import type { Dialog as DialogPrimitive } from 'radix-ui';

/**
 * Layers that other libraries render above our modals, outside the Radix layer stack.
 *
 * Radix sets `pointer-events: none` on `<body>` for the life of a modal layer (Dialog, Sheet,
 * AlertDialog, DropdownMenu). Anything appended to the body by code that isn't Radix inherits that
 * and goes dead even though it paints on top. Listing a host here does three things:
 *
 * - restores its pointer events (the rule in `styles/tailwind.css`, kept in sync by hand);
 * - keeps clicks, focus and Escape inside it from dismissing the modal underneath;
 * - lets {@link ForeignLayerFocusRelease} keep the modal's focus trap from pulling focus back out
 *   of it, so text inputs inside it can be typed into.
 */
export const FOREIGN_LAYER_HOSTS = [
  /** posthog-js appends `div.PostHogSurvey-<id>` to the body, with the survey in a shadow root. */
  '[class^="PostHogSurvey"]',
  /** Sonner's toaster, the list that holds every visible toast. */
  '[data-sonner-toaster]',
  /** TanStack Query devtools, the floating button and the panel it opens. */
  '.tsqd-parent-container',
] as const;

const FOREIGN_LAYER_HOST_SELECTOR = FOREIGN_LAYER_HOSTS.join(', ');

/**
 * Whether an event target sits inside one of the foreign layers. Events from inside a shadow root
 * reach document-level listeners retargeted to the shadow host, which is what these selectors match.
 */
export function isInForeignLayer(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(FOREIGN_LAYER_HOST_SELECTOR) !== null;
}

type DismissGuards = Pick<
  DialogPrimitive.DialogContentProps,
  'onInteractOutside' | 'onEscapeKeyDown'
>;

/**
 * Wraps a content's dismiss handlers so interacting with a foreign layer doesn't close the modal.
 * The consumer's own handler still runs first. Spread the result after `{...props}`.
 */
export function guardForeignLayers({
  onInteractOutside,
  onEscapeKeyDown,
}: DismissGuards): Required<DismissGuards> {
  return {
    onInteractOutside: (event) => {
      onInteractOutside?.(event);
      if (isInForeignLayer(event.target)) event.preventDefault();
    },
    onEscapeKeyDown: (event) => {
      onEscapeKeyDown?.(event);
      if (isInForeignLayer(event.target)) event.preventDefault();
    },
  };
}

/**
 * Lets focus move into a foreign layer while the enclosing modal is open.
 *
 * Radix's focus trap listens for `focusin` and `focusout` on the document and, when focus lands
 * outside the modal's content, pulls it back to the last focused element inside. A survey textarea
 * therefore can't hold focus, and what someone types into it ends up in the modal's form instead.
 *
 * This registers its own `focusin` / `focusout` listeners on the document and stops the event
 * before the trap sees it when the element gaining focus is inside a foreign layer. Everything
 * closer to the target has already run by then: the layer's own handlers, and React's root
 * listeners for the modal's controls. Only later-registered document-level listeners are skipped.
 *
 * Render it inside the modal's content. Child effects run before parent effects, so these listeners
 * are registered before the trap's, and same-phase listeners on one target run in registration
 * order. Re-registration by the trap (it re-subscribes once its container ref resolves) keeps it
 * behind us; nothing re-registers this one.
 */
export function ForeignLayerFocusRelease() {
  React.useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      if (isInForeignLayer(event.target)) event.stopImmediatePropagation();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (isInForeignLayer(event.relatedTarget)) event.stopImmediatePropagation();
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);
  return null;
}
