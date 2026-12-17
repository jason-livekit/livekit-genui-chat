'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  useAgent,
  useAgentExpression,
  useSession,
  type AgentMood,
  type UseSessionReturn,
} from '@livekit/components-react';
import { AgentAudioVisualizerAura, AgentControlBar, AgentSessionProvider } from '@repo/agents-ui';
import { TokenSource } from 'livekit-client';
import { Button } from './Button';
import chroma from 'chroma-js';
import { animate, useMotionValue, useMotionValueEvent, useTransform } from 'motion/react';

import { cn } from '../lib/utils';
import { useTheme } from '../lib/theme';
import { Switch } from './Switch';
import { AnimatePresence, motion } from 'motion/react';
import { Select, SelectContent, SelectItem, SelectTrigger } from './Select';

interface TTS_PROVIDER {
  id: 'fishaudio' | 'inworld' | 'cartesia' | 'gemini' | 'xai';
  label: 'Fish Audio' | 'Inworld' | 'Cartesia' | 'Gemini' | 'SpaceXAI';
}

export const TTS_PROVIDERS: TTS_PROVIDER[] = [
  { id: 'fishaudio', label: 'Fish Audio' },
  { id: 'inworld', label: 'Inworld' },
  { id: 'cartesia', label: 'Cartesia' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'xai', label: 'SpaceXAI' },
] as const;

// Mapping a mood to a color is glue, not library code. Hue carries valence and saturation carries
// intensity, so a recessive mood never out-shouts a strong one.
/* eslint-disable lk-colors/no-hardcoded-color */
export const MOOD_COLORS: Record<AgentMood, `#${string}`> = {
  angry: '#F5222D',
  excited: '#FF7A45',
  happy: '#FFC53D',
  playful: '#F759AB',
  surprised: '#B37FEB',
  anxious: '#D46B08',
  hopeful: '#52C41A',
  empathetic: '#36CFC9',
  curious: '#6600FF',
  sad: '#2F54EB',
  calm: '#1FD5F9',
};

/** Shown when the agent hasn't expressed anything recently. */
const NEUTRAL_COLOR = '#1FD5F9';
/* eslint-enable lk-colors/no-hardcoded-color */

const PRODUCTION_TOKEN_ENDPOINT = 'https://livekit.com/api/expressive-agent/token';
// The endpoint keeps its own allowlist of TTS providers, so a staging page pointed at production
// would test the production list rather than its own. Staging www tracks main.
const STAGING_TOKEN_ENDPOINT = 'https://www-git-main.staging.livekit.io/api/expressive-agent/token';

/** The endpoint matching the deploy this page is served from. */
function defaultTokenEndpoint(): string {
  if (typeof window === 'undefined') {
    return PRODUCTION_TOKEN_ENDPOINT;
  }
  return window.location.hostname.endsWith('.staging.livekit.io')
    ? STAGING_TOKEN_ENDPOINT
    : PRODUCTION_TOKEN_ENDPOINT;
}

export type TtsProvider = (typeof TTS_PROVIDERS)[number]['id'];

/**
 * Eases the visualizer's color to the target mood instead of snapping to it. `colorProgress` holds
 * the animation's live value as it interpolates through `rgba()` strings; `useTransform` converts
 * each tick back to hex through chroma-js.
 */
function useMoodColor(
  mood: AgentMood | null,
  moodColors: Record<AgentMood, `#${string}`>,
): `#${string}` {
  const targetColor = mood ? moodColors[mood] : NEUTRAL_COLOR;
  const colorProgress = useMotionValue<string>(targetColor);
  const hexColor = useTransform(colorProgress, (latestRgba) => chroma(latestRgba).hex());
  const [color, setColor] = useState<`#${string}`>(targetColor);

  useMotionValueEvent(hexColor, 'change', (latestHex) => setColor(`#${latestHex.slice(1)}`));

  useEffect(() => {
    const controls = animate(colorProgress, targetColor, { duration: 1, ease: 'linear' });
    return () => controls.stop();
  }, [targetColor, colorProgress]);

  return color;
}

export interface ExpressiveDemoProps {
  /**
   * Where to fetch a token. Defaults to the endpoint matching this deploy (see
   * `defaultTokenEndpoint`).
   */
  tokenEndpoint?: string;
  className?: string;
}

/**
 * A live Expressive Mode demo: connect, talk, and hear the difference.
 *
 * Expressive mode and the voice ride on the agent dispatch metadata, so changing either reconnects
 * with a freshly dispatched agent.
 */
export function ExpressiveDemo({ tokenEndpoint, className }: ExpressiveDemoProps) {
  const [isExpressiveEnable, setIsExpressiveEnable] = useState(true);
  const [activeTtsProvider, setActiveTtsProvider] = useState<TTS_PROVIDER | undefined>(
    TTS_PROVIDERS[0],
  );
  // The config rides as `agentMetadata` in the fetch options rather than in a closure: a token
  // source caches its last response until those options change, so switching invalidates the
  // cached token by itself and the source can stay stable across renders.
  const tokenSource = useMemo(
    () =>
      TokenSource.custom(async (options) => {
        const res = await fetch(tokenEndpoint ?? defaultTokenEndpoint(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: options.agentMetadata ?? '{}',
        });
        if (!res.ok) {
          throw new Error(`token request failed (${res.status})`);
        }
        const data = await res.json();
        return { serverUrl: data.server_url, participantToken: data.participant_token };
      }),
    [tokenEndpoint],
  );

  const agentMetadata = JSON.stringify({
    expressive: isExpressiveEnable,
    tts: activeTtsProvider?.id,
  });
  const session = useSession(tokenSource, { agentMetadata });

  return (
    <div className={cn('bg-muted/30 flex flex-col items-center rounded-xl border p-8', className)}>
      <AgentSessionProvider session={session}>
        <div className="relative z-10 grid grid-cols-2 items-center gap-2 sm:grid-cols-4">
          <label htmlFor="activeTtsProvider" className="text-mono-caps text-xxs text-right">
            TTS Provider
          </label>
          <Select
            onValueChange={(value) =>
              setActiveTtsProvider(TTS_PROVIDERS.find(({ id }) => value === id))
            }
          >
            <SelectTrigger id="activeTtsProvider" value={activeTtsProvider?.id} className="w-32">
              {activeTtsProvider?.label}
            </SelectTrigger>
            <SelectContent>
              {TTS_PROVIDERS.map(({ id, label }) => (
                <SelectItem key={id} value={id}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <label htmlFor="isExpessiveEnabled" className="text-mono-caps text-xxs text-right">
            Expression
          </label>
          <Switch
            checked={isExpressiveEnable}
            onClick={() => setIsExpressiveEnable((isEnabled) => !isEnabled)}
          />
        </div>

        <ExpressiveStage
          session={session}
          agentMetadata={agentMetadata}
          expressive={isExpressiveEnable}
        />
      </AgentSessionProvider>
    </div>
  );
}

interface ExpressiveStageProps {
  session: UseSessionReturn;
  agentMetadata: string;
  expressive: boolean;
}

function ExpressiveStage({ session, agentMetadata, expressive }: ExpressiveStageProps) {
  const { microphoneTrack, state } = useAgent();
  const { mood, expression } = useAgentExpression();
  const { resolvedTheme } = useTheme();
  const [error, setError] = useState<string | null>(null);

  const color = useMoodColor(mood, MOOD_COLORS);

  // the palette is tuned for dark surfaces: the default cyan sits at 1.8:1 on white, so on a light
  // page every accent gets darkened to clear 3:1
  const light = resolvedTheme === 'light';

  const connected = session.connectionState === 'connected';
  const connecting = session.connectionState === 'connecting';

  const start = async () => {
    setError(null);
    try {
      await session.start();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not start the demo');
    }
  };

  // Both controls ride on dispatch metadata, so changing one needs a freshly dispatched agent.
  // This has to run *after* the render that carries the new metadata: a click handler still holds
  // the previous value, so restarting there would reconnect with the config we just left.
  const applied = useRef(agentMetadata);
  useEffect(() => {
    if (applied.current === agentMetadata) {
      return;
    }
    applied.current = agentMetadata;
    if (session.connectionState !== 'connected') {
      return;
    }
    void (async () => {
      setError(null);
      try {
        await session.end();
        await session.start();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'could not restart the demo');
      }
    })();
  }, [agentMetadata, session]);

  return (
    <>
      <div className="flex h-128 items-center justify-center">
        <AnimatePresence mode="wait">
          {connected || connecting ? (
            <motion.div
              key="controlbar"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="relative flex flex-col items-center">
                <AgentAudioVisualizerAura
                  size="xl"
                  color={color}
                  audioTrack={microphoneTrack}
                  themeMode={light ? 'light' : 'dark'}
                  state={connected ? state : 'disconnected'}
                />
                {connected && expressive && (
                  <div
                    className="absolute top-1/2 left-1/2 max-w-34 -translate-1/2 text-center text-sm"
                    style={{ color }}
                  >
                    {!agentMetadata?.includes('"tts":"xai"') && (
                      <span className="text-mono-caps">{mood ?? 'neutral'}</span>
                    )}

                    {/* the provider's own words: a closed-set token on Fish Audio, free-form on Inworld */}
                    {expression && expression !== mood ? (
                      <div className="text-balanced text-xs dark:opacity-50">{expression}</div>
                    ) : null}
                  </div>
                )}
              </div>
              <AgentControlBar
                variant="livekit"
                isConnected={connected}
                controls={{
                  microphone: true,
                  leave: true,
                  camera: false,
                  screenShare: false,
                  chat: false,
                }}
                className="mx-auto w-80"
              />
            </motion.div>
          ) : (
            <motion.div
              key="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-6 pt-12 text-center"
            >
              <Button
                variant="primary"
                onClick={start}
                disabled={connecting}
                className="h-auto rounded-full px-6 py-2 text-base font-medium"
              >
                Start talking
              </Button>
              <p
                className={cn(
                  'text-muted-foreground max-w-sm text-center text-sm text-balance',
                  error && 'text-red-500',
                )}
              >
                {error ??
                  'Tell it some good news, or some bad news, and listen to how the delivery changes.'}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
