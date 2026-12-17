'use client';

import {
  Children,
  createContext,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import {
  CircleQuestionmarkIcon,
  cn,
  IconButton,
  Popover,
  PopoverAnchor,
  PopoverContent,
  TooltipContentContainer,
} from '@repo/bytes-react';

interface ToggleTipContextValue {
  id: string;
  open: boolean;
  label: string;
  disabled: boolean;
  hasInteractiveContent: boolean;
  handleTriggerPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
  handleTriggerClick: () => void;
  handleTriggerPointerEnter: (e: PointerEvent<HTMLDivElement>) => void;
  handleTriggerPointerLeave: (e: PointerEvent<HTMLDivElement>) => void;
  handleTriggerFocus: () => void;
  handleTriggerBlur: () => void;
  handleContentPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
  handleContentPointerEnter: (e: PointerEvent<HTMLDivElement>) => void;
  handleContentPointerLeave: (e: PointerEvent<HTMLDivElement>) => void;
  handleContentFocus: () => void;
  handleContentBlur: () => void;
  handleContentOpenAutoFocus: (e: Event) => void;
  handleContentCloseAutoFocus: (e: Event) => void;
  handleContentInteractOutside: (e: {
    target: EventTarget | null;
    preventDefault: () => void;
  }) => void;
}

// Separate from ToggleTipContextValue so React Compiler doesn't flag every field on that context
// as a ref access — it does that once any field is ref-typed, even non-ref ones.
interface ToggleTipRefsContextValue {
  // HTMLDivElement because it's typed against Popover.Anchor's `asChild` signature, not the
  // trigger's actual rendered element (button, link, or whatever `children` renders as).
  triggerRef: React.RefObject<HTMLDivElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
}

const ToggleTipContext = createContext<ToggleTipContextValue | undefined>(undefined);
const ToggleTipRefsContext = createContext<ToggleTipRefsContextValue | undefined>(undefined);

export type ToggleTipDelay = 'none' | 'short' | 'medium' | 'long';

const OPEN_DELAY_MS: Record<ToggleTipDelay, number> = {
  none: 0,
  short: 100,
  medium: 400,
  long: 700,
};

const CLOSE_DELAY_MS: Record<ToggleTipDelay, number> = {
  none: 0,
  short: 100,
  medium: 200,
  long: 300,
};

interface ToggleTipProviderContextValue {
  openDelay?: ToggleTipDelay;
}

const ToggleTipProviderContext = createContext<ToggleTipProviderContextValue | undefined>(
  undefined,
);

/**
 * Sets the default `openDelay` tier for every {@link ToggleTip} beneath it that doesn't pass its
 * own `openDelay` prop. Mount once per app root, alongside `TooltipProvider`, so migrated
 * ToggleTips can match that app's prior Tooltip hover-open feel without repeating the tier at
 * every call site.
 */
export function ToggleTipProvider({
  openDelay,
  children,
}: ToggleTipProviderContextValue & { children: React.ReactNode }) {
  return (
    <ToggleTipProviderContext.Provider value={{ openDelay }}>
      {children}
    </ToggleTipProviderContext.Provider>
  );
}

function useToggleTipContext(component: string) {
  const context = useContext(ToggleTipContext);
  if (!context) {
    throw new Error(`<${component}> must be rendered inside <ToggleTip>.`);
  }
  return context;
}

function useToggleTipRefsContext(component: string) {
  const context = useContext(ToggleTipRefsContext);
  if (!context) {
    throw new Error(`<${component}> must be rendered inside <ToggleTip>.`);
  }
  return context;
}

interface ToggleTipProps {
  label?: string;
  /**
   * Set when the trigger/content's content contains interactive content (e.g. a link), which is
   * invalid inside `role="tooltip"`. Switches the trigger and content to popover/dialog ARIA
   * semantics — open/close behavior (hover, focus, click) is unaffected.
   */
  hasInteractiveContent?: boolean;
  /** Suppresses the tooltip entirely — ToggleTipTrigger renders just its own content. */
  disabled?: boolean;
  /** Whether the tooltip should open on mount — for VR snapshots of the opened state. */
  defaultOpen?: boolean;
  /**
   * Mouse-hover open delay tier — `'none'` (0ms), `'short'` (100ms), `'medium'` (400ms), or
   * `'long'` (700ms, the default). Click, keyboard, and touch activation are always instant,
   * regardless of this setting. Omit to inherit the nearest {@link ToggleTipProvider}'s
   * default, which each app sets once at its root to match its prior Tooltip feel.
   */
  openDelay?: ToggleTipDelay;
  /**
   * Grace period before closing after the pointer leaves the trigger or content — `'none'` (0ms),
   * `'short'` (100ms, the default), `'medium'` (200ms), or `'long'` (300ms). The grace period
   * exists so moving from the trigger into the content doesn't dismiss the tooltip — use `'none'`
   * for triggers packed close enough together (e.g. adjacent icons in a row) that lingering while
   * the pointer crosses between them reads as a stuck tooltip.
   */
  closeDelay?: ToggleTipDelay;
  /**
   * Opens the tooltip on keyboard focus alone, not just hover or Enter/Space. Off by default —
   * most triggers have their own visible label, so a sighted keyboard user doesn't need the
   * tooltip to confirm what they've tabbed onto. Turn on for triggers that carry no visible
   * label of their own (e.g. a collapsed sidebar rail toggle), where focus is the only cue a
   * keyboard user gets. No effect when `hasInteractiveContent` is set, since that content needs
   * an explicit open gesture rather than opening automatically underfoot.
   */
  shouldOpenOnFocus?: boolean;
  /**
   * Ignores a tap as an open gesture on touch devices — for triggers whose tap already performs a
   * real action (most buttons and links), where a tooltip appearing alongside that action is just
   * noise. Hover, keyboard, and pen input are unaffected. Off by default; non-action triggers
   * (like the default `?` help icon) still rely on tap-to-reveal.
   */
  shouldIgnoreTouchOpen?: boolean;
  /**
   * Shorthand trigger — pass the trigger element here and use `children` as the tooltip content,
   * instead of composing with {@link ToggleTipTrigger}/{@link ToggleTipContent}. Omit to use the
   * default icon-button trigger.
   */
  trigger?: React.ReactNode;
  /** Shorthand for {@link ToggleTipContent}'s `side` — only applies in `trigger` mode. */
  tooltipSide?: Parameters<typeof ToggleTipContent>[0]['side'];
  /** Shorthand for {@link ToggleTipContent}'s `align` — only applies in `trigger` mode. */
  tooltipAlign?: Parameters<typeof ToggleTipContent>[0]['align'];
  /** Shorthand for {@link ToggleTipContent}'s `className` — only applies in `trigger` mode. */
  className?: string;
  /**
   * Shorthand for {@link ToggleTipContent}'s `shouldRenderInline` — only applies in `trigger`
   * mode. See {@link PopoverContent}'s `shouldRenderInline` for when to reach for this.
   */
  shouldRenderInline?: boolean;
  children: React.ReactNode;
}

/**
 * Root component. Compose with {@link ToggleTipTrigger} and {@link ToggleTipContent}, the same
 * way as {@link Popover}/`PopoverTrigger`/`PopoverContent` or the Radix Tooltip primitives:
 *
 * ```tsx
 * <ToggleTip>
 *   <ToggleTipTrigger>Some label</ToggleTipTrigger>
 *   <ToggleTipContent>Some helpful text.</ToggleTipContent>
 * </ToggleTip>
 * ```
 *
 * {@link ToggleTipTrigger} renders its own `<button type="button">` by default — pass `asChild`
 * when `children` is already a focusable trigger element (a `Button`, `Link`, etc.):
 *
 * ```tsx
 * <ToggleTipTrigger asChild><IconButton label="Help">...</IconButton></ToggleTipTrigger>
 * ```
 *
 * Or use the `trigger` shorthand for simple cases, with `children` as the tooltip content:
 *
 * ```tsx
 * <ToggleTip trigger={<IconButton label="Help">...</IconButton>}>Some helpful text.</ToggleTip>
 * ```
 */
export function ToggleTip({
  label = 'Help',
  hasInteractiveContent = false,
  disabled = false,
  defaultOpen = false,
  openDelay,
  closeDelay,
  shouldOpenOnFocus = false,
  shouldIgnoreTouchOpen = false,
  trigger,
  tooltipSide,
  tooltipAlign,
  className,
  shouldRenderInline = false,
  children,
}: ToggleTipProps) {
  const id = useId();
  const providerConfig = useContext(ToggleTipProviderContext);
  const resolvedOpenDelay = openDelay ?? providerConfig?.openDelay ?? 'long';
  const resolvedCloseDelay = closeDelay ?? 'short';
  const [open, setOpen] = useState(defaultOpen);
  const openRef = useRef(open);
  const pointerTypeRef = useRef('');
  // Set on a mouse/pen pointerdown, cleared on the next pointerup anywhere in the document. Lets
  // handleTriggerFocus tell a click-driven focus (which must not reopen a tooltip that pointerdown
  // just closed) apart from a genuine keyboard Tab.
  const isPointerDownRef = useRef(false);
  const openTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hoverCloseTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closedByHoverRef = useRef(false);
  const hasInteractedOutsideRef = useRef(false);
  const isFocusedRef = useRef(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const blurCheckTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  // Stable identity (not recreated per render) so the `removeEventListener` calls below and in
  // handleTriggerPointerDown always match whichever `addEventListener` call is currently pending.
  const handlePointerUp = useCallback(() => {
    isPointerDownRef.current = false;
  }, []);

  useEffect(() => {
    // Cleanup the timeouts when the component unmounts
    return () => {
      clearTimeout(openTimeoutRef.current);
      clearTimeout(hoverCloseTimeoutRef.current);
      clearTimeout(blurCheckTimeoutRef.current);
      document.removeEventListener('pointerup', handlePointerUp);
    };
  }, [handlePointerUp]);

  const cancelPendingOpen = () => clearTimeout(openTimeoutRef.current);
  const cancelHoverClose = () => clearTimeout(hoverCloseTimeoutRef.current);

  // Blurring the trigger to tab into the content (or vice versa) shouldn't dismiss the
  // tooltip — only a genuine focusout to somewhere else should. `relatedTarget` support on
  // blur events is inconsistent across browsers, so check `document.activeElement` instead,
  // deferred a tick so the browser has finished landing focus on wherever it's going.
  const isFocusWithinToggleTip = () =>
    !!(
      triggerRef.current?.contains(document.activeElement) ||
      contentRef.current?.contains(document.activeElement)
    );

  const scheduleHoverClose = () => {
    hoverCloseTimeoutRef.current = setTimeout(() => {
      // Guard against firing on an already-closed ToggleTip (e.g. blurring toward a
      // sibling ToggleTip after this one was already dismissed via Escape) — that would be
      // a no-op setOpen(false), so onCloseAutoFocus never runs to reset closedByHoverRef,
      // leaving it stuck `true` and corrupting the *next* open/close cycle.
      if (!openRef.current) return;
      closedByHoverRef.current = true;
      setOpen(false);
    }, CLOSE_DELAY_MS[resolvedCloseDelay]);
  };

  // Track the pointer type that initiated the interaction so handleTriggerClick
  // can distinguish non-touch pointer clicks (hover already handles those)
  // from touch/keyboard clicks (which need an explicit toggle here).
  const handleTriggerPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    pointerTypeRef.current = e.pointerType;
    if (e.pointerType === 'touch') return;
    // A mouse/pen press closes an already-open tooltip right away, before whatever the resulting
    // click does (open a dropdown, navigate, submit) — otherwise the tooltip can linger at the
    // same anchor point behind newly opened UI.
    isPointerDownRef.current = true;
    document.addEventListener('pointerup', handlePointerUp, { once: true });
    if (openRef.current) {
      cancelHoverClose();
      setOpen(false);
    }
  };

  const handleTriggerClick = () => {
    // The trigger is a plain Popover.Anchor (see below), not a Popover.Trigger, specifically so
    // it never intercepts the click — a trigger can be a real link or button with its own default
    // action (e.g. navigation), and that action must go through untouched. That means we own
    // toggling entirely: mouse/pen already closed (if open) on pointerdown above, so a click from
    // those needs no further action outside the fallback below. Touch has no hover state, and a
    // keyboard-triggered click carries no pointer type at all, so both toggle explicitly here
    // unless shouldIgnoreTouchOpen opts touch out, since its tap already performs an action.
    if (
      pointerTypeRef.current === '' ||
      (pointerTypeRef.current === 'touch' && !shouldIgnoreTouchOpen)
    ) {
      setOpen((o) => !o);
    } else if (openRef.current) {
      // Fallback for a mouse/pen click with no preceding pointerdown (e.g. a synthetic `.click()`).
      setOpen(false);
    }
    pointerTypeRef.current = '';
  };

  const handleTriggerPointerEnter = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') {
      cancelHoverClose();
      const ms = OPEN_DELAY_MS[resolvedOpenDelay];
      if (ms === 0) {
        setOpen(true);
      } else {
        openTimeoutRef.current = setTimeout(() => setOpen(true), ms);
      }
    }
  };

  const handleTriggerPointerLeave = (e: PointerEvent<HTMLDivElement>) => {
    // Cancel a pending delayed-open first — otherwise a pointer that enters and leaves before the
    // timer fires would leave a stray setOpen(true) armed, popping the tooltip open moments after
    // the pointer has already moved away (with no close timer armed to dismiss it, since the
    // tooltip was never actually open yet).
    cancelPendingOpen();
    // While the trigger holds keyboard focus, only blur (or Escape) should close it — the
    // pointer leaving is incidental, not a dismissal signal.
    if (e.pointerType !== 'touch' && !isFocusedRef.current) {
      scheduleHoverClose();
    }
  };

  // Focus alone doesn't open the tooltip unless `shouldOpenOnFocus` is set — only Enter/Space
  // (click) or hover does otherwise. Still track focus and cancel any pending close, since a
  // keyboard user tabbing onto an already-open (hover- or click-opened) trigger shouldn't have
  // it dismissed out from under them. Skip touch: it has no meaningful "focused but closed"
  // state to track.
  const handleTriggerFocus = () => {
    if (pointerTypeRef.current === 'touch') return;
    isFocusedRef.current = true;
    cancelHoverClose();
    clearTimeout(blurCheckTimeoutRef.current);
    // A mouse/pen click also focuses the trigger — without this guard, that focus would
    // immediately reopen what handleTriggerPointerDown just closed. Keyboard Tab never sets
    // isPointerDownRef, so shouldOpenOnFocus still opens it for that case.
    if (shouldOpenOnFocus && !hasInteractiveContent && !isPointerDownRef.current) {
      setOpen(true);
    }
  };

  const handleTriggerBlur = () => {
    isFocusedRef.current = false;
    if (pointerTypeRef.current === 'touch') return;
    clearTimeout(blurCheckTimeoutRef.current);
    blurCheckTimeoutRef.current = setTimeout(() => {
      if (!isFocusWithinToggleTip()) scheduleHoverClose();
    }, 0);
  };

  // Tracks that the pointer landed on the content via mouse/pen so handleContentFocus can tell a
  // click-driven focus (e.g. clicking to select text, which lands on the content's Radix-injected
  // tabIndex={-1}) apart from a genuine keyboard Tab into interior interactive content. Doesn't
  // close on pointerdown like handleTriggerPointerDown does — that would break starting a text
  // selection drag.
  const handleContentPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    isPointerDownRef.current = true;
    document.addEventListener('pointerup', handlePointerUp, { once: true });
  };

  const handleContentPointerEnter = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') {
      cancelHoverClose();
    }
  };

  const handleContentPointerLeave = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' && !isFocusedRef.current) {
      scheduleHoverClose();
    }
  };

  // Lets keyboard users tab from the trigger into interior interactive content (e.g. a link)
  // without the pending hover-close (armed by the trigger's blur, below) dismissing it first.
  const handleContentFocus = () => {
    if (!isPointerDownRef.current) {
      isFocusedRef.current = true;
    }
    cancelHoverClose();
    clearTimeout(blurCheckTimeoutRef.current);
  };

  const handleContentBlur = () => {
    isFocusedRef.current = false;
    clearTimeout(blurCheckTimeoutRef.current);
    blurCheckTimeoutRef.current = setTimeout(() => {
      if (!isFocusWithinToggleTip()) scheduleHoverClose();
    }, 0);
  };

  // Radix auto-focuses the content on open by default. Only let that through for keyboard-opened
  // interactive content — that's the one case with something inside worth tabbing into. Otherwise
  // (plain tooltip text, or opened via mouse/touch) focus must stay put on the trigger.
  const handleContentOpenAutoFocus = (e: Event) => {
    if (!hasInteractiveContent || !isFocusedRef.current) {
      e.preventDefault();
    }
  };

  // Mirrors Radix's own non-modal Popover.Content: an outside pointer-down or focus shift marks
  // the dismissal as "from outside", so closing shouldn't steal focus back to the trigger — only
  // a "from here" dismissal (Escape) does. Radix tracks this itself via its own Popover.Trigger
  // registration; ours has to replicate it, since the trigger here is a Popover.Anchor instead
  // (see ToggleTipTrigger for why) and doesn't register with Radix's context. A click back on the
  // trigger itself doesn't count as "outside" either — matches Radix's own exclusion, checked
  // against our own triggerRef instead of its (unset) one.
  const handleContentInteractOutside = (e: {
    target: EventTarget | null;
    preventDefault: () => void;
  }) => {
    if (e.target instanceof Node && triggerRef.current?.contains(e.target)) {
      e.preventDefault();
      return;
    }
    hasInteractedOutsideRef.current = true;
  };

  const handleContentCloseAutoFocus = (e: Event) => {
    if (closedByHoverRef.current) {
      e.preventDefault();
      closedByHoverRef.current = false;
      return;
    }
    e.preventDefault();
    if (!hasInteractedOutsideRef.current) {
      triggerRef.current?.focus();
    }
    hasInteractedOutsideRef.current = false;
  };

  const contextValue: ToggleTipContextValue = {
    id,
    open,
    label,
    disabled,
    hasInteractiveContent,
    handleTriggerPointerDown,
    handleTriggerClick,
    handleTriggerPointerEnter,
    handleTriggerPointerLeave,
    handleTriggerFocus,
    handleTriggerBlur,
    handleContentPointerDown,
    handleContentPointerEnter,
    handleContentPointerLeave,
    handleContentFocus,
    handleContentBlur,
    handleContentOpenAutoFocus,
    handleContentCloseAutoFocus,
    handleContentInteractOutside,
  };
  const refsContextValue: ToggleTipRefsContextValue = { triggerRef, contentRef };

  // Compound usage passes ToggleTipTrigger/ToggleTipContent as children directly; the `trigger`
  // shorthand instead passes the trigger element via the `trigger` prop and treats `children` as
  // the tooltip content. Detect which mode is in use by checking for a ToggleTipTrigger child.
  const isCompound = Children.toArray(children).some(
    (child) => isValidElement(child) && child.type === ToggleTipTrigger,
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <ToggleTipContext.Provider value={contextValue}>
        <ToggleTipRefsContext.Provider value={refsContextValue}>
          {isCompound ? (
            children
          ) : (
            <>
              {/* The `trigger` shorthand has always assumed a complete, already-interactive
                  element (a button, link, etc.) — asChild here preserves that contract. */}
              <ToggleTipTrigger asChild={trigger !== undefined}>{trigger}</ToggleTipTrigger>
              <ToggleTipContent
                side={tooltipSide}
                align={tooltipAlign}
                className={className}
                shouldRenderInline={shouldRenderInline}
              >
                {children}
              </ToggleTipContent>
            </>
          )}
        </ToggleTipRefsContext.Provider>
      </ToggleTipContext.Provider>
    </Popover>
  );
}

interface ToggleTipTriggerProps extends React.ComponentPropsWithoutRef<'button'> {
  /**
   * Set when `children` is already a focusable trigger element (a `Button`, `Link`, or another
   * component that forwards a ref and accepts DOM props) — merges trigger behavior directly onto
   * it instead of wrapping it in a `<button>`. Mirrors the `asChild` convention used elsewhere in
   * the design system (`Button`, `IconButton`, `Popover`).
   */
  asChild?: boolean;
  /**
   * Defaults to a ghost IconButton with an info icon, labeled from ToggleTip's `label`. Pass
   * `null` explicitly (rather than omitting `children`) for a real, custom `<button>` with no
   * visible content of its own — e.g. a hit-target strip styled entirely through `className`.
   */
  children?: React.ReactNode;
}

export const ToggleTipTrigger = forwardRef<HTMLButtonElement, ToggleTipTriggerProps>(
  function ToggleTipTrigger({ className, asChild = false, children, ...rest }, ref) {
    const ctx = useToggleTipContext('ToggleTipTrigger');
    const refs = useToggleTipRefsContext('ToggleTipTrigger');

    const resolvedChildren =
      children === undefined ? (
        <IconButton
          type="button"
          variant="ghost"
          label={ctx.label}
          tooltip={false}
          disabled={ctx.disabled}
          className={cn(
            'text-fg4 h-min w-min rounded-full transition-colors',
            ctx.disabled ? 'cursor-default' : 'cursor-help hover:text-fg3 focus:text-fg3',
            className,
          )}
        >
          <CircleQuestionmarkIcon aria-hidden />
        </IconButton>
      ) : asChild ? (
        children
      ) : (
        // Rest spreads first so the fixed `type` below can't be overridden by a stray prop.
        <button {...rest} type="button" ref={ref} className={className}>
          {children}
        </button>
      );

    if (ctx.disabled) {
      return resolvedChildren;
    }

    return (
      // Popover.Anchor, not Popover.Trigger — Trigger composes its own click-to-toggle handler
      // onto the child (via Radix's `composeEventHandlers`, gated on `event.defaultPrevented`),
      // which is indistinguishable from the child's own default action. A trigger that's a real
      // link or submit button would have that action silently swallowed. Anchor has no click
      // behavior of its own, so `handleTriggerClick` above owns toggling directly and the child's
      // default action always goes through untouched.
      <PopoverAnchor
        ref={refs.triggerRef}
        asChild
        // Radix's Popover.Trigger defaults to aria-haspopup="dialog"/aria-expanded/aria-controls,
        // which describe a disclosure or dialog trigger. The tooltip pattern uses only
        // aria-describedby — strip the rest so this reads as a tooltip, not a popup control.
        // Interactive content flips this to real popover semantics instead.
        aria-describedby={!ctx.hasInteractiveContent && ctx.open ? ctx.id : undefined}
        aria-haspopup={ctx.hasInteractiveContent ? 'dialog' : undefined}
        aria-expanded={ctx.hasInteractiveContent ? ctx.open : undefined}
        aria-controls={ctx.hasInteractiveContent && ctx.open ? ctx.id : undefined}
        onClick={ctx.handleTriggerClick}
        onPointerDown={ctx.handleTriggerPointerDown}
        onPointerEnter={ctx.handleTriggerPointerEnter}
        onPointerLeave={ctx.handleTriggerPointerLeave}
        onFocus={ctx.handleTriggerFocus}
        onBlur={ctx.handleTriggerBlur}
      >
        {resolvedChildren}
      </PopoverAnchor>
    );
  },
);

interface ToggleTipContentProps {
  side?: Parameters<typeof PopoverContent>[0]['side'];
  align?: Parameters<typeof PopoverContent>[0]['align'];
  className?: string;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
  'aria-hidden'?: boolean;
  /** See {@link PopoverContent}'s `shouldRenderInline`. */
  shouldRenderInline?: boolean;
  children: React.ReactNode;
}

export function ToggleTipContent({
  side = 'bottom',
  align,
  className,
  onClick,
  'aria-hidden': ariaHidden,
  shouldRenderInline = false,
  children,
}: ToggleTipContentProps) {
  const ctx = useToggleTipContext('ToggleTipContent');
  const refs = useToggleTipRefsContext('ToggleTipContent');

  if (ctx.disabled) {
    return null;
  }

  return (
    <PopoverContent
      ref={refs.contentRef}
      id={ctx.id}
      asChild
      shouldRenderInline={shouldRenderInline}
      role={ctx.hasInteractiveContent ? 'dialog' : 'tooltip'}
      aria-label={ctx.hasInteractiveContent ? ctx.label : undefined}
      aria-hidden={ariaHidden}
      sideOffset={5}
      side={side}
      align={align}
      className="bg-bg3"
      onPointerDown={ctx.handleContentPointerDown}
      onPointerEnter={ctx.handleContentPointerEnter}
      onPointerLeave={ctx.handleContentPointerLeave}
      onFocus={ctx.handleContentFocus}
      onBlur={ctx.handleContentBlur}
      onOpenAutoFocus={ctx.handleContentOpenAutoFocus}
      onCloseAutoFocus={ctx.handleContentCloseAutoFocus}
      onInteractOutside={ctx.handleContentInteractOutside}
    >
      <TooltipContentContainer className={cn('max-w-64', className)} onClick={onClick}>
        {children}
      </TooltipContentContainer>
    </PopoverContent>
  );
}
