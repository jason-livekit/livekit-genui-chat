import type { ReactNode } from 'react';
import { Badge, StatusIndicator, ToggleTip, type Status } from '@repo/bytes-react';

export interface SessionStatusProps {
  status: 'preparing' | 'active' | 'inactive' | 'success' | 'warning' | 'failed' | undefined;
  label: string;
  tooltip?: ReactNode;
  variant?: 'default' | 'badge';
}

export function toStatusIndicatorProps(status: SessionStatusProps['status']): {
  status: Status;
  shouldPulse?: boolean;
} {
  switch (status) {
    case 'preparing':
      return { status: 'pending' };
    case 'active':
      return { status: 'success' };
    case 'success':
      return { status: 'success', shouldPulse: false };
    case 'inactive':
      return { status: 'muted' };
    case 'warning':
      return { status: 'warning' };
    case 'failed':
      return { status: 'critical' };
    case undefined:
      return { status: 'default' };
  }
}

function toBadgeVariant(
  status: SessionStatusProps['status'],
): 'success' | 'warning' | 'error' | 'muted' {
  switch (status) {
    case 'success':
    case 'active':
      return 'success';
    case 'warning':
      return 'warning';
    case 'failed':
      return 'error';
    case 'preparing':
    case 'inactive':
    case undefined:
      return 'muted';
  }
}

export function SessionStatus(props: SessionStatusProps) {
  const content =
    props.variant === 'badge' ? (
      <Badge size="large" variant={toBadgeVariant(props.status)}>
        {props.label}
      </Badge>
    ) : props.status === undefined ? (
      <span className="text-xxs text-mono-caps font-bold">{props.label}</span>
    ) : (
      <StatusIndicator {...toStatusIndicatorProps(props.status)} message={props.label} />
    );

  if (!props.tooltip) {
    return content;
  }

  return <ToggleTip trigger={<button type="button">{content}</button>}>{props.tooltip}</ToggleTip>;
}
