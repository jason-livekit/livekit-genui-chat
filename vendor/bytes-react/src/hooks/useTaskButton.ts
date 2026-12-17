import React, { useCallback, useState } from 'react';

export function useTaskButton({
  onClick,
  isPending,
}: {
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => Promise<unknown>;
  isPending?: boolean;
}) {
  const [taskState, setTaskState] = useState<'idle' | 'pending'>('idle');

  const handleClick = useCallback(
    async (event: React.MouseEvent<HTMLButtonElement>) => {
      if (typeof onClick === 'function') {
        setTaskState('pending');
        try {
          await onClick(event);
        } finally {
          // The task owns its error handling; the button only guarantees it
          // never stays stuck in the pending state after the task settles.
          setTaskState('idle');
        }
      }
    },
    [onClick],
  );

  const isPendingState = isPending === true || (isPending === undefined && taskState === 'pending');

  return { handleClick, isPendingState };
}
