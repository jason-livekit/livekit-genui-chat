'use client';

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react';
import {
  deriveConsentStatus,
  subscribeToOsanoConsent,
  type AnalyticsConsentStatus,
} from '@repo/osano';
import { motion } from 'motion/react';

import { ArrowUpRightIcon } from '../../gen/icons';
import { cn } from '../lib/utils';
import { Button } from './Button';

const subscribeToHydration = () => () => {};

/** Derives the canonical watch URL from an embed `src` (e.g. `.../embed/<id>?...`). */
function deriveWatchUrl(embedSrc: string): string | null {
  try {
    const { pathname } = new URL(embedSrc);
    const videoId = pathname.split('/').filter(Boolean).pop();
    return videoId ? `https://www.youtube.com/watch?v=${videoId}` : null;
  } catch {
    return null;
  }
}

type YouTubeIframeProps = Omit<
  ComponentPropsWithoutRef<'iframe'>,
  'children' | 'src' | 'srcDoc' | 'title'
> & {
  src: string;
  title: string;
  /** Applied to the video container in both the blocked and playing states. */
  className?: string;
  /** Replaces the default consent message and button shown in the acknowledgment overlay. */
  children?: ReactNode;
};

export function YouTubeIframe({ className, children, ...props }: YouTubeIframeProps) {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const [granted, setGranted] = useState<AnalyticsConsentStatus>('unavailable');
  const [acknowledged, setAcknowledged] = useState(false);
  const watchUrl = deriveWatchUrl(props.src);

  useEffect(() => {
    return subscribeToOsanoConsent((consent) => {
      setGranted(deriveConsentStatus(consent, 'MARKETING'));
    });
  }, []);

  const showOverlay = hydrated && granted !== 'granted' && !acknowledged;

  return (
    <div className={cn('bg-bg2 relative aspect-video w-full overflow-hidden', className)}>
      {hydrated && <iframe {...props} className="absolute inset-0 h-full w-full border-0" />}
      {showOverlay && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="bg-bg2/70 dark:bg-bg0/70 text-fg2 backdrop-blur-xs absolute inset-0 flex h-full flex-col items-center justify-center gap-4 overflow-y-auto p-4 text-center text-sm"
          >
            {children ?? (
              <>
                <p role="status" className="max-w-sm text-balance">
                  Playing this video means you consent to
                  <br />
                  YouTube's use of marketing cookies.
                </p>
                <Button
                  size="sm"
                  type="button"
                  variant="secondary"
                  onClick={() => setAcknowledged(true)}
                >
                  OK
                </Button>
              </>
            )}
          </motion.div>
          {watchUrl && (
            <a
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-fg2 hover:text-fg1 bg-bg1/80 absolute bottom-2 right-2 flex items-center gap-1 rounded-sm px-2 py-1 text-xs"
            >
              Watch on YouTube
              <ArrowUpRightIcon className="size-3" />
            </a>
          )}
        </>
      )}
    </div>
  );
}
