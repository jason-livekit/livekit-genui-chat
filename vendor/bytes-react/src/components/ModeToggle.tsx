'use client';

import * as React from 'react';

import {
  MoonIcon,
  MoonSolidIcon,
  StudioDisplayIcon,
  StudioDisplaySolidIcon,
  SunIcon,
  SunSolidIcon,
} from '../../gen/icons';
import { cn } from '../lib/utils';
import { useTheme } from '../lib/theme';
import { Tabs, TabsList, TabsTrigger } from './Tabs';

export interface ModeToggleProps {
  /** Show text labels alongside icons. */
  showLabels?: boolean;
}

export function ModeToggle({ showLabels = false }: ModeToggleProps) {
  const { setTheme, theme } = useTheme();

  return (
    <Tabs
      value={theme ?? 'system'}
      onValueChange={(value) => {
        if (value === 'light' || value === 'dark' || value === 'system') {
          setTheme(value);
        }
      }}
      // Stretch to fill (flex) only for the labelled instance (user settings).
      // The icon-only variant keeps its production fit-content width.
      className={cn(!showLabels && 'w-fit')}
    >
      <TabsList
        variant="segmented"
        className={cn(
          // Icon-only: match the production padding and let the control size to
          // its content instead of stretching the segments full-width.
          !showLabels && 'inline-flex w-fit [&_button]:px-2 [&_button]:py-1 [&_button]:leading-4',
        )}
      >
        <TabsTrigger value="light" aria-label="Light theme">
          {theme === 'light' ? (
            <SunSolidIcon className="h-4 w-4" />
          ) : (
            <SunIcon className="h-4 w-4" />
          )}
          {showLabels && <span>Light</span>}
        </TabsTrigger>
        <TabsTrigger value="dark" aria-label="Dark theme">
          {theme === 'dark' ? (
            <MoonSolidIcon className="h-4 w-4" />
          ) : (
            <MoonIcon className="h-4 w-4" />
          )}
          {showLabels && <span>Dark</span>}
        </TabsTrigger>
        <TabsTrigger value="system" aria-label="System theme">
          {theme === 'system' ? (
            <StudioDisplaySolidIcon className="h-4 w-4" />
          ) : (
            <StudioDisplayIcon className="h-4 w-4" />
          )}
          {showLabels && <span>System</span>}
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
