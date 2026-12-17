'use client';

import * as React from 'react';
import { Accordion as AccordionPrimitive } from 'radix-ui';

import { ChevronBottomIcon } from '../../gen/icons';
import { cn } from '../lib/utils';

/**
 * A set of headings that reveal associated content sections.
 *
 * @see {@link https://www.radix-ui.com/primitives/docs/components/accordion}
 */
export type AccordionProps =
  | Omit<AccordionPrimitive.AccordionSingleProps, 'orientation'>
  | Omit<AccordionPrimitive.AccordionMultipleProps, 'orientation'>;

const Accordion = React.forwardRef<HTMLDivElement, AccordionProps>((props, ref) => {
  if (props.type === 'single') {
    return <AccordionPrimitive.Root ref={ref} {...props} orientation="vertical" />;
  }

  return <AccordionPrimitive.Root ref={ref} {...props} orientation="vertical" />;
});
Accordion.displayName = 'Accordion';

const AccordionItem = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Item>
>(({ className, ...props }, ref) => (
  <AccordionPrimitive.Item
    ref={ref}
    className={cn('border-separator1 border-b last:border-0', className)}
    {...props}
  />
));
AccordionItem.displayName = 'AccordionItem';

const AccordionHeader = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Header>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Header>
>(({ className, ...props }, ref) => (
  <AccordionPrimitive.Header ref={ref} className={cn('flex', className)} {...props} />
));
AccordionHeader.displayName = 'AccordionHeader';

const AccordionTrigger = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Trigger>
>(({ children, className, ...props }, ref) => (
  <AccordionPrimitive.Trigger
    ref={ref}
    className={cn(
      'group text-fg1 hover:text-fg0 flex flex-1 items-start justify-between gap-4 rounded px-1 py-3 text-left text-sm font-medium transition-colors outline-hidden',
      'focus-visible:ring-fgAccentPrimary1 focus-visible:ring-offset-bg1 focus-visible:ring-1 focus-visible:ring-offset-2',
      'disabled:pointer-events-none disabled:opacity-50',
      className,
    )}
    {...props}
  >
    {children}
    <ChevronBottomIcon
      aria-hidden
      className="text-fg3 mt-0.5 size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180"
    />
  </AccordionPrimitive.Trigger>
));
AccordionTrigger.displayName = 'AccordionTrigger';

const AccordionContent = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Content>
>(({ children, className, ...props }, ref) => (
  <AccordionPrimitive.Content
    ref={ref}
    className={cn(
      'text-fg2 overflow-hidden text-sm motion-reduce:animate-none',
      'data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down',
      className,
    )}
    {...props}
  >
    <div className="px-1 pt-1 pb-4">{children}</div>
  </AccordionPrimitive.Content>
));
AccordionContent.displayName = 'AccordionContent';

export { Accordion, AccordionContent, AccordionHeader, AccordionItem, AccordionTrigger };
