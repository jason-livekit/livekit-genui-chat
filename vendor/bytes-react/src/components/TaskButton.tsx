import React from 'react';

import { useTaskButton } from '../hooks/useTaskButton';
import type { ButtonProps } from './Button';
import { Button } from './Button';
import { Spinner } from './Spinner';

interface TaskButtonProps extends ButtonProps {
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => Promise<unknown>;
  isPending?: boolean;
}

/**
 * The `TaskButton` component is a button that can be in a pending state while an asynchronous
 * `onClick` task is being performed.
 */
export function TaskButton(props: TaskButtonProps) {
  if (props.size === 'icon' && process.env.NODE_ENV === 'development') {
    console.warn('TaskButton size "icon" is deprecated — use <TaskIconButton> instead.');
  }

  const { onClick, isPending, disabled, ...rest } = props;
  const { handleClick, isPendingState } = useTaskButton({ onClick, isPending });
  return (
    <Button
      onClick={handleClick}
      disabled={isPendingState || disabled}
      data-pending={isPendingState}
      {...rest}
    >
      {props.children && (
        <span className="transition-opacity group-data-[pending=true]:opacity-0">
          {props.children}
        </span>
      )}
      <div
        aria-hidden
        className="absolute top-0 left-0 flex h-full w-full items-center justify-center group-data-[pending=false]:opacity-0 group-data-[pending=true]:opacity-100"
      >
        <Spinner />
      </div>
    </Button>
  );
}
