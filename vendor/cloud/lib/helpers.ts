import { PaymentModes, ProjectStatus } from '@/gen/proto/api_common_pb';
import type { Project } from '@/gen/proto/model_pb';
import { ProjectMemberRole } from '@/gen/proto/model_pb';
import { ProjectSurveyApplicationKind, ProjectSurveyTeamSize } from '@/gen/proto/project_survey_pb';

export function notEmpty<TValue>(value: TValue | null | undefined): value is TValue {
  return value !== null && value !== undefined;
}

export const clamp = (x: number, min: number, max: number) => {
  // these prevent errors in the inputs from propagating
  if (max < min) {
    console.warn(`clamp error: max < min, ${max} < ${min}`);
    console.trace();
    return min;
  }
  if (min > max) {
    console.warn(`clamp error: min > max, ${max} < ${min}`);
    console.trace();
    return max;
  }

  if (x < min) return min;
  if (x > max) return max;
  return x;
};

interface ValueWithUnit {
  value: string;
  unit: string;
}

export function nameForProjectStatus(status: ProjectStatus): string {
  switch (status) {
    case ProjectStatus.Ok:
      return 'OK';
    case ProjectStatus.OverdueBill:
      return 'Overdue Bill';
    case ProjectStatus.Warning:
      return 'Warning';
    case ProjectStatus.ExceedsLimit:
      return 'Exceeds Limit';
    case ProjectStatus.Suspended:
      return 'Suspended';
    default:
      return 'Error: Unrecognized status';
  }
}

export function nameForRole(role: ProjectMemberRole): string {
  switch (role) {
    case ProjectMemberRole.ADMIN:
      return 'Admin';
    case ProjectMemberRole.INVITED:
      return 'Invited';
    case ProjectMemberRole.READ:
      return 'Read';
    case ProjectMemberRole.WRITE:
      return 'Write';
    default:
      return 'Error: Unrecognized role';
  }
}

export function descriptionForRole(role: ProjectMemberRole): string {
  switch (role) {
    case ProjectMemberRole.ADMIN:
      return 'Allow full access and control, including billing and user management.';
    case ProjectMemberRole.INVITED:
      return 'Pending invite acceptance.';
    case ProjectMemberRole.READ:
      return 'Allow read-only access to the dashboard, excluding billing.';
    case ProjectMemberRole.WRITE:
      return 'Allow full access to the dashboard and write permissions to settings, excluding billing.';
    default:
      return '';
  }
}

export function nameForPaymentMode(mode: PaymentModes): string {
  switch (mode) {
    case PaymentModes.Managed:
      return 'Managed';
    case PaymentModes.CustomerInitiated:
      return 'Customer Initiated';
    case PaymentModes.AutoCharge:
      return 'Auto Charge';
    default:
      return 'Error: Unrecognized payment mode';
  }
}

const KILOBYTE = 1000;
const MEGABYTE = KILOBYTE * 1000;
const GIGABYTE = MEGABYTE * 1000;
const TERABYTE = GIGABYTE * 1000;
const PETABYTE = TERABYTE * 1000;

export function readableBandwidthAsComponents(bytes: number, fractionDigits = 2): ValueWithUnit {
  if (bytes >= PETABYTE) {
    return {
      value: (bytes / PETABYTE).toFixed(fractionDigits).toString(),
      unit: 'PB',
    };
  } else if (bytes >= TERABYTE) {
    return {
      value: (bytes / TERABYTE).toFixed(fractionDigits).toString(),
      unit: 'TB',
    };
  } else if (bytes >= GIGABYTE) {
    return {
      value: (bytes / GIGABYTE).toFixed(fractionDigits).toString(),
      unit: 'GB',
    };
  } else if (bytes >= MEGABYTE) {
    return {
      value: Math.round(bytes / MEGABYTE).toString(),
      unit: 'MB',
    };
  } else if (bytes > 0) {
    return {
      value: '<1',
      unit: 'MB',
    };
  } else {
    return {
      value: '0',
      unit: 'MB',
    };
  }
}

export function readableBandwidth(bytes: number, fractionDigits?: number): string {
  const bw = readableBandwidthAsComponents(bytes, fractionDigits);
  return bw.value + bw.unit;
}

export function readableTeamSize(teamSize: ProjectSurveyTeamSize) {
  switch (teamSize) {
    case ProjectSurveyTeamSize.ProjectSurveyTeamSizeOne:
      return '1';
    case ProjectSurveyTeamSize.ProjectSurveyTeamSizeTwoToTen:
      return '2-10';
    case ProjectSurveyTeamSize.ProjectSurveyTeamSizeElevenToNinetyNine:
      return '11-99';
    case ProjectSurveyTeamSize.ProjectSurveyTeamSizeOverOneHundred:
      return '100+';
    case ProjectSurveyTeamSize.ProjectSurveyTeamSizeSkipped:
      return 'N/A';
  }
  return 'N/A';
}

export function readableApplicationKind(applicationKind: ProjectSurveyApplicationKind) {
  switch (applicationKind) {
    case ProjectSurveyApplicationKind.ProjectSurveyApplicationKindLivestreaming:
      return 'Live Streaming';
    case ProjectSurveyApplicationKind.ProjectSurveyApplicationKindRobotics:
      return 'Robotics';
    case ProjectSurveyApplicationKind.ProjectSurveyApplicationKindSpatialComputing:
      return 'Spatial Computing';
    case ProjectSurveyApplicationKind.ProjectSurveyApplicationKindTelephony:
      return 'Telephony';
    case ProjectSurveyApplicationKind.ProjectSurveyApplicationKindVideoConferencing:
      return 'Video Conferencing';
    case ProjectSurveyApplicationKind.ProjectSurveyApplicationKindOther:
      return 'Other';
    case ProjectSurveyApplicationKind.ProjectSurveyApplicationKindSkipped:
      return 'N/A';
  }
  return 'N/A';
}

export function billingBandwidthAsComponents(bytes: number): ValueWithUnit {
  if (bytes >= PETABYTE) {
    return {
      value: (bytes / PETABYTE).toFixed(2).toString(),
      unit: 'PB',
    };
  } else if (bytes >= TERABYTE) {
    return {
      value: (bytes / TERABYTE).toFixed(2).toString(),
      unit: 'TB',
    };
  } else {
    return {
      value: Math.ceil(bytes / GIGABYTE).toString(),
      unit: 'GB',
    };
  }
}

export function billingBandwidth(bytes: number): string {
  const bw = billingBandwidthAsComponents(bytes);
  return `${bw.value} ${bw.unit}`;
}

// decimalDivide is a way to get one digit in the tenths decimal place iff it's
// not zero.  (toFixed(1) will ALWAYS place a decimal place even if it is zero.)
// You could generalize this by adding a third parameter `decimalPlaces` and
// replacing the 10 below with `Math.pow(10, decimalPlaces)`.  In the current
// implementation, decimalPlaces = 1.
const decimalDivide = (numerator: number, denominator: number) =>
  Math.floor((numerator / denominator) * 10) / 10;

export const readableNumber = (n: number): string => {
  if (n < 1_000) {
    return decimalDivide(n, 1).toString(); // round numbers in cases of floating-point division
  } else if (n < 1_000_000) {
    return decimalDivide(n, 1_000) + 'K';
  } else if (n < 1_000_000_000) {
    return decimalDivide(n, 1_000_000) + 'M';
  } else {
    return decimalDivide(n, 1_000_000_000) + 'B';
  }
};

export function readableDate(date: Date): string {
  const formatter = new Intl.DateTimeFormat('en-us', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return formatter.format(date);
}

export function simplePlurals(n: number, s: string): string {
  if (n === 1 || n === -1) {
    return `${n} ${s}`;
  } else {
    return `${n} ${s}s`;
  }
}

export function socketUrl(project: Project): string {
  return (
    (process.env.NODE_ENV === 'production' ||
    !process.env.NEXT_PUBLIC_GRPC_WEB_URL.includes('localhost')
      ? 'wss://'
      : 'ws://') +
    project.subdomain +
    process.env.NEXT_PUBLIC_WS_PROJECT_DOMAIN_SUFFIX
  );
}
