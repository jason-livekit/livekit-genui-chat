/*
 * The model and effort menu, shared by the chat and the voice page, and the hook that
 * remembers a setting in this browser.
 */
import { useState } from 'react';
import { Badge } from '@bytes/src/components/Badge';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuPortal, DropdownMenuRadioGroup, DropdownMenuRadioItem,
  DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTriggerButton,
} from '@bytes/src/components/DropdownMenu';
import { CheckIcon, TriangleExclamationIcon } from '@bytes/gen/icons';
import { IN_ARTIFACT } from './api.js';
import { EFFORTS, EFFORT_NOTE, MODELS, MORE_MODELS, effortFor, effortsFor, findModel } from './models.js';

// The artifact's Claude access takes only these efforts; locally the API takes all five.
export const OFFERED_EFFORTS = IN_ARTIFACT ? EFFORTS.filter((e) => ['low', 'medium', 'high'].includes(e.id)) : EFFORTS;

// Model and effort, like Claude's own picker: the current models up top, then effort and
// older models in submenus. The effort shown is the one the request runs at: a model that
// doesn't take the chosen level runs at the nearest lower one, and Haiku 4.5 takes none.
export function ModelPicker({ model, effort, onModel, onEffort }) {
  const m = findModel(model);
  const offered = effortsFor(m).filter((x) => OFFERED_EFFORTS.includes(x));
  const runs = offered.length ? effortFor({ efforts: offered.map((x) => x.id) }, effort) : null;
  const older = MORE_MODELS.find((x) => x.id === model);
  const checkRight = 'pl-2 pr-8 text-sm [&>span:first-child]:left-auto [&>span:first-child]:right-2';
  const check = <CheckIcon className="text-fgAccentPrimary1 size-4" />;
  const pickerBadge = 'font-sans! text-xs! font-medium! normal-case! tracking-normal! px-1.5 py-0.5';
  return (
    <DropdownMenu>
      <DropdownMenuTriggerButton variant="ghost" size="sm" aria-label="Model and effort" className="text-xs">
        <span className="text-fg2">{m.label}</span> {runs && <span className="text-fg4">{runs.label}</span>}
      </DropdownMenuTriggerButton>
      <DropdownMenuContent align="end" side="top" className="min-w-52">
        <DropdownMenuRadioGroup value={model} onValueChange={onModel}>
          {MODELS.map((x) => (
            <DropdownMenuRadioItem key={x.id} value={x.id} className={checkRight} ItemIndicator={check}>
              {x.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        {/* submenus portal so they sit beside the menu instead of being clipped inside it */}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="text-sm" disabled={!runs}>
            <span className="flex-1">Effort</span>
            <span className="text-fg3 mr-1">{runs ? runs.label : 'None'}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuPortal>
          <DropdownMenuSubContent className="w-72">
            <DropdownMenuLabel className="text-fg3 text-xs font-normal leading-snug">{EFFORT_NOTE}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={runs?.id} onValueChange={onEffort}>
              {offered.map((x) => (
                <DropdownMenuRadioItem key={x.id} value={x.id} className={checkRight} ItemIndicator={check}>
                  <span className="flex items-center gap-2">
                    {x.label}
                    {/* sentence case, like Claude's own picker (Badge is mono caps by default) */}
                    {x.recommended && <Badge variant="muted" className={pickerBadge}>Recommended</Badge>}
                    {x.warning && <Badge variant="warning" className={pickerBadge} leftIcon={<TriangleExclamationIcon />}>{x.warning}</Badge>}
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="text-sm">
            <span className="flex-1">More models</span>
            {older && <span className="text-fg3 mr-1">{older.label}</span>}
          </DropdownMenuSubTrigger>
          <DropdownMenuPortal>
          <DropdownMenuSubContent className="min-w-44">
            <DropdownMenuRadioGroup value={model} onValueChange={onModel}>
              {MORE_MODELS.map((x) => (
                <DropdownMenuRadioItem key={x.id} value={x.id} className={checkRight} ItemIndicator={check}>
                  {x.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// A setting remembered in this browser (falls back to the default if storage is unavailable or stale).
export function useRemembered(key, fallback, isValid) {
  const [value, setValue] = useState(() => {
    try { const v = localStorage.getItem(key); return v && isValid(v) ? v : fallback; } catch { return fallback; }
  });
  const set = (v) => { setValue(v); try { localStorage.setItem(key, v); } catch { /* not remembered */ } };
  return [value, set];
}
