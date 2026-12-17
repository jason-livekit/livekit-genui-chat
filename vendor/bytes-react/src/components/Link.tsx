import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { ArrowUpRightIcon } from '../icons/central-line';
import { isExternalLink as detectExternalLink } from '../lib/is-external-link';
import { cn } from '../lib/utils';
import { useLinkComponent } from './LinkComponentContext';

export const linkVariants = cva(
  'inline-flex items-center gap-[0.2em] underline decoration-1 underline-offset-[0.15em] transition-colors',
  {
    variants: {
      variant: {
        primary: 'text-fg0 focus-visible:fgAccentPrimary1 hover:text-fgAccentPrimary1',
        secondary: 'text-fg3 focus-visible:fgAccentPrimary1 hover:text-fgAccentPrimary1',
      },
    },
  },
);

export type LinkVariant = NonNullable<VariantProps<typeof linkVariants>['variant']>;

export type LinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> &
  VariantProps<typeof linkVariants> & {
    isExternal?: boolean;
  };

export function Link({ className, variant, isExternal, href, children, ...props }: LinkProps) {
  const Link = useLinkComponent();
  const external = isExternal ?? detectExternalLink(href);

  return (
    // oxlint-disable-next-line react-compiler/static-components
    <Link
      href={href}
      className={cn(linkVariants({ variant }), className)}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      {...props}
    >
      {children}
      {external && <ArrowUpRightIcon className="size-[0.75em]" />}
    </Link>
  );
}
