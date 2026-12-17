import type { ComponentType, SVGProps } from 'react';
import type { CreatorId, ProviderId } from '@repo/content-central/inference-models-gen';

import AssemblyaiIcon from '../../gen/icons/integration-logos/AssemblyaiIcon';
import AssistantIcon from '../../gen/icons/custom/AssistantIcon';
import AzureIcon from '../../gen/icons/integration-logos/AzureIcon';
import BasetenIcon from '../../gen/icons/integration-logos/BasetenIcon';
import CartesiaIcon from '../../gen/icons/integration-logos/CartesiaIcon';
import CerebrasIcon from '../../gen/icons/integration-logos/CerebrasIcon';
import DeepgramIcon from '../../gen/icons/integration-logos/DeepgramIcon';
import DeepseekIcon from '../../gen/icons/integration-logos/DeepseekIcon';
import ElevenlabsIcon from '../../gen/icons/integration-logos/ElevenlabsIcon';
import FishaudioIcon from '../../gen/icons/integration-logos/FishaudioIcon';
import GeminiIcon from '../../gen/icons/integration-logos/GeminiIcon';
import GemmaIcon from '../../gen/icons/integration-logos/GemmaIcon';
import GradiumIcon from '../../gen/icons/integration-logos/GradiumIcon';
import GroqGIcon from '../../gen/icons/integration-logos/GroqGIcon';
import InworldIcon from '../../gen/icons/integration-logos/InworldIcon';
import LkLogoReduced1CIcon from '../../gen/icons/custom/LkLogoReduced1CIcon';
import MoonshotaiIcon from '../../gen/icons/integration-logos/MoonshotaiIcon';
import OpenAiIcon from '../../gen/icons/integration-logos/OpenAiIcon';
import QwenIcon from '../../gen/icons/integration-logos/QwenIcon';
import RimeIcon from '../../gen/icons/integration-logos/RimeIcon';
import SpeechmaticsIcon from '../../gen/icons/integration-logos/SpeechmaticsIcon';
import VercelIcon from '../../gen/icons/integration-logos/VercelIcon';
import XaiIcon from '../../gen/icons/integration-logos/XaiIcon';
import { cn } from '../lib/utils';

type DeprecatedPartnerId = 'cerebras' | 'qwen';

// Partial, deliberately: the model catalog is generated from cloud-config and can gain a provider
// (e.g. `vercel`) before anyone draws its logo. Requiring an entry per id would turn every catalog
// regen into a build break; lookups already fall back to AssistantIcon for anything unmapped.
const PARTNER_ICON_MAP: Partial<
  Record<CreatorId | ProviderId | DeprecatedPartnerId, ComponentType<SVGProps<SVGSVGElement>>>
> = {
  assemblyai: AssemblyaiIcon,
  azure: AzureIcon,
  baseten: BasetenIcon,
  cartesia: CartesiaIcon,
  cerebras: CerebrasIcon,
  deepgram: DeepgramIcon,
  deepseek: DeepseekIcon,
  elevenlabs: ElevenlabsIcon,
  fishaudio: FishaudioIcon,
  gemma: GemmaIcon,
  google: GeminiIcon,
  gradium: GradiumIcon,
  groq: GroqGIcon,
  inworld: InworldIcon,
  livekit: LkLogoReduced1CIcon,
  moonshotai: MoonshotaiIcon,
  openai: OpenAiIcon,
  qwen: QwenIcon,
  rime: RimeIcon,
  speechmatics: SpeechmaticsIcon,
  vercel: VercelIcon,
  xai: XaiIcon,
};

/**
 * Renders the logo icon for a given inference model creator or provider.
 *
 * Use `className` to style all icons uniformly, and `classNames` to apply overrides for individual
 * creators.
 *
 * @example
 *
 * ```tsx
 * <InferencePartnerIcon
 *   creatorId="google"
 *   className="size-4"
 *   classNames={{ google: 'text-blue-500' }}
 * />;
 * ```
 */
export function InferencePartnerIcon(props: {
  /**
   * The creator or partner identifier (e.g. `"openai"`, `"google"`, `"cartesia"`). If not provided,
   * the fallback icon will be rendered.
   */
  partnerId: CreatorId | ProviderId | undefined;
  /** Class name applied to every creator icon. */
  className?: string;
  /** Per-creator class name overrides. Merged with `className` via `cn()`. */
  classNames?: Partial<Record<CreatorId | ProviderId, string>>;
}) {
  const IconComponent = props.partnerId
    ? (PARTNER_ICON_MAP[props.partnerId] ?? AssistantIcon)
    : AssistantIcon;

  return (
    <IconComponent
      className={cn(
        'size-4 shrink-0',
        props.className,
        props.partnerId ? props.classNames?.[props.partnerId] : null,
      )}
    />
  );
}
