'use client';

import * as React from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { CheckIcon } from '@repo/bytes-react';

import {
  overlayContentAnimationStyles,
  overlayContentStyles,
  overlayItemStyles,
} from '../lib/overlay-styles';
import { cn } from '../lib/utils';
import { HighlightedText } from './HighlightedText';
import { Input } from './Input';
import { ScrollArea } from './ScrollArea';

export type ComboboxOption = {
  label: string;
  value: string;
  description?: string;
  disabled?: boolean;
};

// Empty-state messages may be a ReactNode or a render fn that receives a `close`
// callback. Consumers that surface an action (e.g. "Create a new agent") use the
// fn form so they can close the popover before triggering an overlay that
// would otherwise stack on top of it.
export type ComboboxEmptyMessage = React.ReactNode | ((close: () => void) => React.ReactNode);

interface ComboboxProps {
  /**
   * Applied to the text input, so a <Label htmlFor> outside the component
   * resolves to the control the user actually types into.
   */
  id?: string;
  options: ComboboxOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string;
  noOptionsMessage?: ComboboxEmptyMessage;
  noResultsMessage?: ComboboxEmptyMessage;
  disabled?: boolean;
  className?: string;
  'aria-describedby'?: string;
}

const Combobox = React.forwardRef<HTMLInputElement, ComboboxProps>(
  (
    {
      id,
      options,
      value,
      onValueChange,
      onOpenChange,
      placeholder = 'Search...',
      noOptionsMessage = '\u2014',
      noResultsMessage = 'No results found',
      disabled,
      className,
      'aria-describedby': ariaDescribedby,
    },
    ref,
  ) => {
    const [open, setOpen] = React.useState(false);
    const [inputValue, setInputValue] = React.useState('');
    const inputRef = React.useRef<HTMLInputElement>(null);
    const contentRef = React.useRef<HTMLDivElement>(null);

    React.useImperativeHandle(ref, () => inputRef.current!);

    // An Effect Event so the notification tracks the latest `onOpenChange` without re-firing
    // when the consumer passes a new callback instance.
    const notifyOpenChange = React.useEffectEvent((next: boolean) => {
      onOpenChange?.(next);
    });

    React.useEffect(() => {
      notifyOpenChange(open);
    }, [open]);

    // Resolve the display label for the current value: use the matching option's label if
    // one exists, otherwise fall back to the raw value (arbitrary text).
    const displayLabel = options.find((o) => o.value === value)?.label ?? value ?? '';

    const filteredOptions = React.useMemo(
      () =>
        options.filter((option) => option.label.toLowerCase().includes(inputValue.toLowerCase())),
      [options, inputValue],
    );

    function handleSelect(option: ComboboxOption) {
      onValueChange?.(option.value);
      setInputValue(option.label);
      setOpen(false);
      inputRef.current?.blur();
    }

    function commitInputValue() {
      const text = inputValue.trim();
      // If the text exactly matches an option label, commit its value.
      const match = options.find((o) => o.label.toLowerCase() === text.toLowerCase());
      onValueChange?.(match ? match.value : text);
    }

    function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
      setInputValue(e.target.value);
      if (!open) setOpen(true);
    }

    function handleFocus() {
      setInputValue(displayLabel);
      setOpen(true);
      // Select all text on focus so the user can start typing to replace. `select()` also
      // focuses in Chromium, so skip it once focus has moved on or the dropdown reopens.
      requestAnimationFrame(() => {
        const input = inputRef.current;
        if (input && document.activeElement === input) input.select();
      });
    }

    function handleBlur(e: React.FocusEvent) {
      // Don't close if focus moved into the dropdown content.
      const relatedTarget = e.relatedTarget as HTMLElement | null;
      if (contentRef.current?.contains(relatedTarget)) return;
      commitInputValue();
      setOpen(false);
    }

    function handleInputKeyDown(e: React.KeyboardEvent) {
      if (e.key === 'Escape') {
        setInputValue(displayLabel);
        setOpen(false);
        inputRef.current?.blur();
        return;
      }

      if (e.key === 'ArrowDown' && open) {
        e.preventDefault();
        const items = contentRef.current?.querySelectorAll<HTMLElement>(
          '[role="option"]:not([aria-disabled="true"])',
        );
        items?.[0]?.focus();
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        // If exactly one option matches, select it; otherwise commit the raw text.
        if (filteredOptions.length === 1 && !filteredOptions[0]!.disabled) {
          handleSelect(filteredOptions[0]!);
        } else {
          commitInputValue();
          setOpen(false);
          inputRef.current?.blur();
        }
      }
    }

    return (
      <PopoverPrimitive.Root open={open}>
        <PopoverPrimitive.Anchor asChild>
          <Input
            ref={inputRef}
            id={id}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-autocomplete="list"
            placeholder={placeholder}
            value={open ? inputValue : displayLabel}
            onChange={handleInputChange}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onKeyDown={handleInputKeyDown}
            disabled={disabled}
            className={cn('text-xs', className)}
            aria-describedby={ariaDescribedby}
          />
        </PopoverPrimitive.Anchor>
        <PopoverPrimitive.Content
          ref={contentRef}
          align="start"
          sideOffset={8}
          collisionPadding={16}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          // Prevent Radix from closing on outside interactions — we manage
          // open state via the input's focus/blur handlers.
          onInteractOutside={(e) => e.preventDefault()}
          className={cn(
            overlayContentStyles,
            overlayContentAnimationStyles,
            'w-[var(--radix-popper-anchor-width)] p-0 text-xs',
            'data-[side=bottom]:translate-y-1 data-[side=top]:-translate-y-1',
          )}
        >
          <ScrollArea className="max-h-48">
            <div className="p-1" role="listbox">
              {options.length === 0 ? (
                <div className="text-fg4 flex items-center justify-center p-2 text-xs">
                  {typeof noOptionsMessage === 'function'
                    ? noOptionsMessage(() => setOpen(false))
                    : noOptionsMessage}
                </div>
              ) : filteredOptions.length === 0 ? (
                <div className="text-fg4 flex items-center justify-center p-2 text-xs">
                  {typeof noResultsMessage === 'function'
                    ? noResultsMessage(() => setOpen(false))
                    : noResultsMessage}
                </div>
              ) : (
                filteredOptions.map((option) => (
                  <div
                    key={option.value}
                    role="option"
                    aria-selected={value === option.value}
                    aria-disabled={option.disabled}
                    tabIndex={option.disabled ? undefined : -1}
                    className={cn(
                      overlayItemStyles,
                      'cursor-pointer transition-colors',
                      option.disabled && 'pointer-events-none opacity-50',
                    )}
                    onClick={() => {
                      if (!option.disabled) handleSelect(option);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        (e.currentTarget.nextElementSibling as HTMLElement)?.focus();
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        const prev = e.currentTarget.previousElementSibling as HTMLElement | null;
                        if (prev) {
                          prev.focus();
                        } else {
                          inputRef.current?.focus();
                        }
                      } else if ((e.key === 'Enter' || e.key === ' ') && !option.disabled) {
                        e.preventDefault();
                        handleSelect(option);
                      } else if (e.key === 'Escape') {
                        setInputValue(displayLabel);
                        setOpen(false);
                        inputRef.current?.focus();
                      }
                    }}
                  >
                    <div className="flex flex-col gap-0.5 truncate">
                      <span className="truncate">
                        <HighlightedText query={inputValue}>{option.label}</HighlightedText>
                      </span>
                      {option.description && (
                        <span className="text-fg4 truncate text-xs">{option.description}</span>
                      )}
                    </div>
                    {value === option.value && (
                      <span className="absolute right-2 flex h-3.5 w-3.5 items-center justify-center">
                        <CheckIcon className="text-fgAccentPrimary1 h-4 w-4" />
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Root>
    );
  },
);
Combobox.displayName = 'Combobox';

export { Combobox };
