import * as React from 'react';

import { cn } from '../lib/utils';

export interface CardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  title: React.ReactNode;
  description?: React.ReactNode;
  footer?: React.ReactNode;
}

export function Card({
  title,
  description,
  className = '',
  children,
  footer,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'border-separator1 flex max-w-lg min-w-100 flex-col gap-10 rounded-lg border p-6 pt-8',
        className,
      )}
      {...props}
    >
      <hgroup className="flex flex-col items-start justify-start gap-2">
        <h1 className="font-display text-fg0 text-xl leading-[30px]">{title}</h1>
        {description ? (
          // A <div>, not a <p>: `description` accepts arbitrary ReactNode, and block-level
          // content inside <p> makes the HTML parser close the <p> early — the server-rendered
          // DOM then differs from React's tree and every full page load throws a hydration
          // error (React #418).
          <div className="text-fg3 text-sm font-normal">{description}</div>
        ) : null}
      </hgroup>
      {children && <div className="flex flex-col gap-6">{children}</div>}
      {footer}
    </div>
  );
}
