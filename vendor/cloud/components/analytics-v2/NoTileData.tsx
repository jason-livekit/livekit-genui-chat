import type React from 'react';

export function NoTileData({
  message = 'No data for the selected time range.',
  wrap = false,
}: {
  message?: React.ReactNode;
  /** Lets a sentence-length message run to several lines instead of truncating. */
  wrap?: boolean;
}) {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div
        className={`border-separator1 bg-bg2 text-fg2 w-fit max-w-full rounded border px-2 py-0.5 text-xs ${
          wrap ? 'text-center text-balance' : 'truncate whitespace-nowrap'
        }`}
      >
        {message}
      </div>
    </div>
  );
}
