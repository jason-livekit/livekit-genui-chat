'use client';

import React from 'react';
import type { BulletPointId } from '@repo/content-central/project-plan';

import {
  ArrowRotateCounterClockwiseIcon,
  ChainLink1Icon,
  CoinsIcon,
  DollarIcon,
  Email1Icon,
  EyeOpenIcon,
  GlobusIcon,
  LineChart1Icon,
  NavSupportIcon,
  PeopleAddedIcon,
  PeopleAddIcon,
  PeopleLikeIcon,
  PinIcon,
  RobotIcon,
  ShieldCheckIcon,
  TelephoneIcon,
  Trending4Icon,
  Voice1Icon,
} from '../../gen/icons';
import { SlackIcon } from '../../gen/icons/custom';
import { NavEvaluationsIcon } from '../icons/central-line';
import { cn } from '../lib/utils';

/**
 * Maps icon IDs to their corresponding icon components. This mapping ensures type safety - if an
 * iconId is added to content-central without being added here, TypeScript will report an error.
 */
const iconMap = {
  robot: RobotIcon,
  'eye-open': EyeOpenIcon,
  'nav-evaluations': NavEvaluationsIcon,
  coins: CoinsIcon,
  globus: GlobusIcon,
  telephone: TelephoneIcon,
  trending: Trending4Icon,
  'people-like': PeopleLikeIcon,
  'people-add': PeopleAddIcon,
  voice: Voice1Icon,
  'arrow-rotate-counter-clockwise': ArrowRotateCounterClockwiseIcon,
  email: Email1Icon,
  'people-added': PeopleAddedIcon,
  'line-chart': LineChart1Icon,
  pin: PinIcon,
  'chain-link': ChainLink1Icon,
  'shield-check': ShieldCheckIcon,
  dollar: DollarIcon,
  slack: SlackIcon,
  'nav-support': NavSupportIcon,
} as const satisfies Record<BulletPointId, React.ComponentType<React.SVGProps<SVGSVGElement>>>;

/**
 * Renders the appropriate icon for a plan bullet point based on its iconId. This component maps
 * iconIds defined in content-central to their corresponding icon components, keeping the React
 * dependency in bytes-react while allowing content-central to remain framework-agnostic.
 */
export function PlanBulletPointIcon(props: {
  /** The bullet point identifier from content-central's plan bullet points. */
  id: BulletPointId;
  /** Additional CSS class names to apply to the icon. */
  className?: string;
}) {
  const IconComponent = iconMap[props.id];
  if (IconComponent === undefined) {
    return null;
  }
  return <IconComponent className={cn('size-4', props.className)} />;
}
