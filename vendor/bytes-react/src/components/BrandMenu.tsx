'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CheckIcon,
  FileDownloadSolidIcon,
  LivekitIcon,
  TitleCaseSolidIcon,
} from '@repo/bytes-react';
import { motion } from 'motion/react';

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from './ui/context-menu';

/** Brand assets are hosted on the marketing site, not whatever origin renders this menu. */
const BRAND_BASE_URL = 'https://livekit.com';

/** SVG copy items, keyed for the prefetch cache and the checkmark state. */
const SVG_ASSETS = {
  icon: '/brand/LK-symbol-colored.svg',
  wordmark: '/brand/LK-wordmark.svg',
} as const;

type SvgAssetKey = keyof typeof SVG_ASSETS;

const MENU_ITEM_CLASSNAMES =
  'hover:[&>svg]:text-fg0 hover:bg-bg2 focus:bg-bg2 flex gap-2 cursor-pointer';

function downloadBrandAssets() {
  const link = document.createElement('a');
  link.href = `${BRAND_BASE_URL}/brand/brand-assets.zip`;
  link.download = 'brand-assets.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function BrandMenu({ children }: { children: React.ReactNode }) {
  const [clickedItems, setClickedItems] = useState<Record<string, boolean>>({});
  // Cache the fetched SVG markup so the click handler can write to the clipboard synchronously
  // (inside the user gesture), rather than awaiting a fetch and losing the gesture.
  const svgCache = useRef<Partial<Record<SvgAssetKey, string>>>({});

  const showCheckmark = (itemKey: string) => {
    setClickedItems((prev) => ({ ...prev, [itemKey]: true }));
    setTimeout(() => {
      setClickedItems((prev) => ({ ...prev, [itemKey]: false }));
    }, 1000);
  };

  // Prefetch the SVGs when the menu opens. This is a cross-origin request to the marketing site,
  // so failures (network, CORS) are logged and leave the cache empty — the copy handler then
  // no-ops instead of copying an empty string.
  const prefetchSvgs = () => {
    (Object.keys(SVG_ASSETS) as SvgAssetKey[]).forEach((key) => {
      if (svgCache.current[key]) return;
      fetch(`${BRAND_BASE_URL}${SVG_ASSETS[key]}`)
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.text();
        })
        .then((svg) => {
          svgCache.current[key] = svg;
        })
        .catch((error) => {
          console.error(`Failed to load brand ${key} SVG:`, error);
        });
    });
  };

  const copySvg = (key: SvgAssetKey) => {
    const svg = svgCache.current[key];
    if (!svg) {
      console.error(`Brand ${key} SVG is not available to copy.`);
      return;
    }
    // Call writeText synchronously to stay within the click's user-activation window.
    navigator.clipboard
      .writeText(svg)
      .then(() => showCheckmark(key))
      .catch((error) => console.error('Failed to copy SVG to clipboard:', error));
  };

  const isSameOrigin = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.location.origin === new URL(BRAND_BASE_URL).origin;
  }, []);

  return (
    <ContextMenu onOpenChange={(open) => open && prefetchSvgs()}>
      <ContextMenuTrigger className="flex items-center gap-2 text-base">
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent
        asChild
        onSelect={(e) => e.preventDefault()}
        className="text-fg1 border-separator1 bg-bg1 z-999 shadow-none drop-shadow-sm"
      >
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
        >
          <ContextMenuItem
            className={MENU_ITEM_CLASSNAMES}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              copySvg('icon');
            }}
          >
            {clickedItems['icon'] ? (
              <CheckIcon className="size-4" />
            ) : (
              <LivekitIcon className="size-4 px-0.5" />
            )}
            Copy icon as SVG
          </ContextMenuItem>
          <ContextMenuItem
            className={MENU_ITEM_CLASSNAMES}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              copySvg('wordmark');
            }}
          >
            {clickedItems['wordmark'] ? (
              <CheckIcon className="size-4" />
            ) : (
              <TitleCaseSolidIcon className="size-4" />
            )}
            Copy wordmark as SVG
          </ContextMenuItem>
          <ContextMenuItem
            className={MENU_ITEM_CLASSNAMES}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              downloadBrandAssets();
              showCheckmark('download');
            }}
          >
            {clickedItems['download'] ? (
              <CheckIcon className="size-4" />
            ) : (
              <FileDownloadSolidIcon className="size-4" />
            )}
            Download brand assets
          </ContextMenuItem>
          <ContextMenuSeparator className="bg-separator1" />
          <ContextMenuItem
            asChild
            onClick={(e) => e.stopPropagation()}
            className={MENU_ITEM_CLASSNAMES}
          >
            <Link
              rel="noopener noreferrer"
              target={isSameOrigin ? '_self' : '_blank'}
              href={`${BRAND_BASE_URL}/brand`}
            >
              View all brand assets
            </Link>
          </ContextMenuItem>
        </motion.div>
      </ContextMenuContent>
    </ContextMenu>
  );
}
