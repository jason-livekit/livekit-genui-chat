import * as React from 'react';
import { useLayoutEffect, useRef } from 'react';

const HOVER_OPEN_DELAY_MS = 250;
const HOVER_CLOSE_DELAY_MS = 200;

/**
 * Owns `FilterableList.Sub`'s hover-open/close debounce timing — scheduling/canceling the open
 * and close timers, and tracking whether the most recent close was keyboard-driven (so
 * `SubContent` knows whether to restore focus). Extracted from `FilterableListSub` to keep that
 * component's Popover wiring readable — see `FilterableList.tsx` for how this is consumed.
 */
export function useHoverFlyoutTiming({
  isOpen,
  qualifiedId,
  setOpenSubId,
  setOpenSubOrigin,
  setActiveItemId,
}: {
  isOpen: boolean;
  qualifiedId: string;
  setOpenSubId: (id: string | null) => void;
  setOpenSubOrigin: (origin: 'keyboard' | 'pointer' | null) => void;
  setActiveItemId: (id: string | null) => void;
}) {
  const openTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closedViaKeyboardRef = useRef(false);

  // Whenever this Sub closes, drop any timer that was mid-flight, otherwise a stale hover timeout
  // could reopen/close it later.
  useLayoutEffect(() => {
    if (!isOpen) {
      clearTimeout(openTimeoutRef.current);
      clearTimeout(closeTimeoutRef.current);
    }
  }, [isOpen]);

  React.useEffect(
    () => () => {
      clearTimeout(openTimeoutRef.current);
      clearTimeout(closeTimeoutRef.current);
    },
    [],
  );

  function cancelScheduledOpen() {
    clearTimeout(openTimeoutRef.current);
  }

  function cancelScheduledClose() {
    clearTimeout(closeTimeoutRef.current);
  }

  function scheduleOpen() {
    cancelScheduledClose();
    openTimeoutRef.current = setTimeout(() => {
      setOpenSubId(qualifiedId);
      setOpenSubOrigin('pointer');
    }, HOVER_OPEN_DELAY_MS);
  }

  function scheduleClose() {
    cancelScheduledOpen();
    closeTimeoutRef.current = setTimeout(() => setOpenSubId(null), HOVER_CLOSE_DELAY_MS);
  }

  function openNow() {
    cancelScheduledOpen();
    cancelScheduledClose();
    setOpenSubId(qualifiedId);
    setOpenSubOrigin('pointer');
  }

  function requestKeyboardClose() {
    closedViaKeyboardRef.current = true;
    setActiveItemId(qualifiedId);
    setOpenSubId(null);
  }

  function consumeClosedViaKeyboard() {
    const was = closedViaKeyboardRef.current;
    closedViaKeyboardRef.current = false;
    return was;
  }

  return {
    scheduleOpen,
    cancelScheduledOpen,
    scheduleClose,
    cancelScheduledClose,
    openNow,
    requestKeyboardClose,
    consumeClosedViaKeyboard,
  };
}
