'use client';

import React, { useEffect, useState, type ReactNode } from 'react';
import NextLink from 'next/link';
import { SiYoutube } from '@icons-pack/react-simple-icons';
import { detectGpcSignal, showOsanoCookieSettings } from '@repo/osano';

import {
  GdprIcon,
  GithubIcon,
  HipaaIcon,
  LkLogoReduced,
  SlackIcon,
  Soc2Icon,
  XIcon,
} from '../../gen/icons';
import { cn } from '../lib/utils';
import { StatusIndicator, type Status } from './StatusIndicator';

// https://support.atlassian.com/statuspage/docs/top-level-status-and-incident-impact-calculations/
type StatusMessage =
  // | 'service under maintenance' // blue
  | 'all systems operational' // success
  | 'partial system outage' // moderate
  | 'minor service outage' // moderate
  | 'degraded system service' // moderate
  | 'partially degraded service' // moderate
  | 'major system outage' // serious
  | 'unknown'; // hidden

type AllowedListIds = keyof typeof LINK_LISTS;

const STATUS_URL = 'https://status.livekit.io/index.json';
const LINK_CLASSNAMES = 'text-left text-sm cursor-pointer hover:underline';
const LINK_LISTS = {
  product: [
    { label: 'Agent platform', href: 'https://livekit.com/products/agent-platform' },
    { label: 'Media server', href: 'https://github.com/livekit/livekit' },
    { label: 'SDKs', href: 'https://docs.livekit.io/reference/' },
    { label: 'Cloud dashboard', href: 'https://cloud.livekit.io' },
    { label: 'Security', href: 'https://livekit.com/security' },
    { label: 'Terms of service', href: 'https://livekit.com/legal/terms-of-service' },
  ],
  resources: [
    { label: 'Documentation', href: 'https://docs.livekit.io/' },
    { label: 'Community', href: 'https://community.livekit.io' },
    { label: 'Startup Program', href: 'https://livekit.com/startups' },
    { label: 'Coding agent support', href: 'https://docs.livekit.io/mcp' },
    { label: 'Brand assets', href: 'https://livekit.com/brand' },
    { label: 'Video codecs', href: 'https://livekit.com/webrtc/codecs-guide' },
    { label: 'Codec bitrates', href: 'https://livekit.com/webrtc/bitrate-guide' },
    { label: 'WebRTC browser test', href: 'https://livekit.com/webrtc/browser-test' },
    { label: 'Connection test', href: 'https://livekit.com/webrtc/connection-test' },
  ],
  company: [
    { label: 'About', href: 'https://livekit.com/about' },
    { label: 'Blog', href: 'https://livekit.com/blog' },
    { label: 'Careers', href: 'https://livekit.com/careers' },
    { label: 'Open source', href: 'https://github.com/livekit/livekit/blob/master/LICENSE' },
  ],
};

const COMPLIANCE_BADGES = [
  { name: 'SOC 2 Type II', Icon: Soc2Icon },
  { name: 'GDPR', Icon: GdprIcon },
  { name: 'HIPAA', Icon: HipaaIcon },
];

interface StatusIndicatorProps {
  overrideStatus?: StatusMessage;
}

function CloudStatusIndicator({ overrideStatus }: StatusIndicatorProps) {
  const [statusMessage, setStatusMessage] = useState<StatusMessage>(overrideStatus ?? 'unknown');

  useEffect(() => {
    if (!overrideStatus) {
      fetch(STATUS_URL)
        .then((response) => response.json())
        .then((data) => {
          return data?.status?.description?.toLowerCase() ?? 'unknown';
        })
        .catch((error) => {
          console.error('Error fetching status:', error);
          return 'unknown';
        })
        .then((status: StatusMessage) => {
          setStatusMessage(status ?? 'unknown');
        });
    } else {
      setStatusMessage(overrideStatus);
    }
  }, [overrideStatus]);

  let status: Status;
  switch (statusMessage) {
    case 'all systems operational':
      status = 'success';
      break;
    default:
      status = 'muted';
      break;
  }

  return statusMessage !== 'unknown' ? (
    <a target="_blank" href="https://status.livekit.io">
      <StatusIndicator status={status} message={statusMessage} />
    </a>
  ) : null;
}

function GpcAcknowledgment() {
  const [gpcDetected, setGpcDetected] = useState(false);

  useEffect(() => {
    setGpcDetected(detectGpcSignal());
  }, []);

  if (!gpcDetected) return null;

  return (
    <p className="text-fg3 text-xs">
      We've detected and honored your Global Privacy Control opt-out signal.
    </p>
  );
}

interface LinkListProps {
  heading: string;
  siteRootUrl: string;
  items: { label: string; href: string }[];
  children?: ReactNode;
}

function LinkList({ siteRootUrl, heading, items, children }: LinkListProps) {
  return (
    <div className="text-fg0 space-y-4">
      <h2 className="text-group-heading font-semibold">{heading}</h2>
      <ul className="text-fg0 flex flex-col gap-4">
        {items.map(({ href, label }) => {
          const hrefWithoutSiteRootUrl = href.replace(siteRootUrl, '');
          const target = hrefWithoutSiteRootUrl.startsWith('/') ? undefined : '_blank';
          const rel = hrefWithoutSiteRootUrl.startsWith('/') ? undefined : 'noopener noreferrer';

          return (
            <li key={label} className="h-5 leading-5">
              <NextLink
                rel={rel}
                target={target}
                href={hrefWithoutSiteRootUrl}
                className={LINK_CLASSNAMES}
              >
                {label}
              </NextLink>
            </li>
          );
        })}
        {children !== undefined && children !== null && children !== false && (
          <li key="children">{children}</li>
        )}
      </ul>
    </div>
  );
}

function Link({
  children,
  href = '',
  siteRootUrl,
  ...props
}: React.ComponentProps<typeof NextLink | 'a'> & { siteRootUrl: string }) {
  const normalizedHref = String(href).replace(siteRootUrl, '');
  const target = normalizedHref.startsWith('/') ? undefined : '_blank';
  const rel = normalizedHref.startsWith('/') ? undefined : 'noopener noreferrer';

  return (
    <NextLink href={normalizedHref} target={target} rel={rel} {...props}>
      {children}
    </NextLink>
  );
}

export interface FooterProps {
  siteRootUrl: string;
  themeModeToggle?: React.ReactNode;
  allowedListIds?: AllowedListIds[];
  /** @property overrideStatus: For storybook testing only */
  overrideStatus?: StatusMessage;
  className?: string;
}

export function Footer({
  siteRootUrl,
  themeModeToggle,
  allowedListIds = ['product', 'resources', 'company'],
  overrideStatus,
  className,
}: FooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className={cn('w-full', className)}>
      <div className="border-separator1 border-t px-6 py-16">
        <div className="mx-auto flex w-full max-w-7xl flex-col justify-between gap-8 lg:flex-row">
          <div className="flex min-w-52 flex-1 flex-col space-y-2">
            <Link
              siteRootUrl={siteRootUrl}
              href="https://livekit.com/"
              aria-label="LiveKit homepage"
            >
              <div className="inline-block">
                <LkLogoReduced className="h-5 w-5" width="24" height="24" />
              </div>
            </Link>
            <p className="text-fg3 text-sm text-balance">
              The open source framework and cloud platform for voice, video, and physical AI agents.
            </p>
            {/* theme  mode toggle */}
            {themeModeToggle}
            <div className="flex grow flex-col justify-end space-y-4">
              <div className="flex items-end gap-4">
                {COMPLIANCE_BADGES.map(({ name, Icon }) => (
                  <Link
                    key={name}
                    siteRootUrl={siteRootUrl}
                    href="https://livekit.com/security"
                    aria-label={`${name} compliant`}
                  >
                    <Icon className="h-9 w-auto opacity-80 hover:opacity-100" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
          <div
            className={cn(
              'grid w-full max-w-4xl grid-cols-1 gap-x-4 gap-y-12 sm:grid-cols-2',
              allowedListIds.length === 3 && 'md:grid-cols-[1fr_1fr_1fr_auto]',
              allowedListIds.length === 4 && 'lg:grid-cols-[1fr_1fr_1fr_1fr_auto]',
            )}
          >
            {allowedListIds.includes('product') && (
              <LinkList
                key="product"
                siteRootUrl={siteRootUrl}
                heading="Products"
                items={LINK_LISTS.product}
              />
            )}
            {allowedListIds.includes('resources') && (
              <LinkList
                key="resources"
                siteRootUrl={siteRootUrl}
                heading="Resources"
                items={LINK_LISTS.resources}
              />
            )}
            {allowedListIds.includes('company') && (
              <LinkList
                key="company"
                siteRootUrl={siteRootUrl}
                heading="Company"
                items={LINK_LISTS.company}
              >
                <div className="mt-8 flex flex-col space-y-4">
                  <h2 className="text-group-heading font-bold">Keep in touch</h2>
                  <div className="flex items-center gap-3">
                    <a
                      aria-label="GitHub"
                      target="_blank"
                      rel="noopener noreferrer"
                      href="https://github.com/livekit"
                      className="p-0.5"
                    >
                      <GithubIcon className="hover:text-fg0 size-4" />
                    </a>
                    <a
                      aria-label="X"
                      target="_blank"
                      rel="noopener noreferrer"
                      href="https://x.com/livekit"
                      className="p-0.5"
                    >
                      <XIcon className="hover:text-fg0 size-4" />
                    </a>
                    <a
                      aria-label="Slack"
                      target="_blank"
                      rel="noopener noreferrer"
                      href="https://livekit.com/join-slack"
                      className="p-0.5"
                    >
                      <SlackIcon className="hover:text-fg0 size-4" />
                    </a>
                    <a
                      aria-label="YouTube"
                      target="_blank"
                      rel="noopener noreferrer"
                      href="https://www.youtube.com/@livekit_io"
                      className="p-0.5"
                    >
                      <SiYoutube className="hover:text-fg0 size-5" />
                    </a>
                  </div>
                  <a
                    href="https://maps.google.com/?q=369+Sutter+St,+San+Francisco,+CA"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-fg3 hover:text-fg0 text-xs"
                  >
                    369 Sutter St, San Francisco, CA
                  </a>
                </div>
              </LinkList>
            )}
          </div>
        </div>
      </div>

      <div className="border-separator1 border-t px-6 pb-16">
        <div className="text-fg3 mx-auto flex w-full max-w-7xl flex-col gap-3 pt-3 text-xs lg:flex-row lg:justify-between">
          <div className="flex flex-col flex-wrap gap-3 lg:flex-row lg:gap-1">
            <p>
              © {currentYear} LiveKit. Engineered and designed worldwide.{' '}
              <br className="md:hidden" /> All rights reserved.
            </p>
            <div className="mr-4 flex flex-wrap text-balance">
              <Link
                target="_blank"
                href="https://livekit.com/legal/terms-of-service"
                siteRootUrl={siteRootUrl}
                className="whitespace-nowrap hover:underline"
              >
                Terms of Service
              </Link>
              <span className="mx-1">|</span>
              <Link
                target="_blank"
                href="https://livekit.com/legal/cookie-policy"
                siteRootUrl={siteRootUrl}
                className="whitespace-nowrap hover:underline"
              >
                Cookie Policy
              </Link>
              <span className="mx-1">|</span>
              <button
                type="button"
                onClick={showOsanoCookieSettings}
                className="cursor-pointer whitespace-nowrap hover:underline"
              >
                Cookie Preferences
              </button>
              <span className="mx-1">|</span>
              <Link
                target="_blank"
                href="https://livekit.com/legal/privacy-policy"
                siteRootUrl={siteRootUrl}
                className="whitespace-nowrap hover:underline"
              >
                Privacy Policy
              </Link>
              <span className="mx-1">|</span>
              <Link
                target="_blank"
                href="https://livekit.com/security"
                siteRootUrl={siteRootUrl}
                className="whitespace-nowrap hover:underline"
              >
                Security
              </Link>
            </div>
            <GpcAcknowledgment />
          </div>
          <div>
            <CloudStatusIndicator overrideStatus={overrideStatus} />
          </div>
        </div>
      </div>
    </footer>
  );
}
