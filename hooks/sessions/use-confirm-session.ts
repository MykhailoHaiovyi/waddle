'use client';

import { useMutation } from '@tanstack/react-query';

import { useInvalidate } from '@/hooks/shared/use-invalidate';

import { confirmSession } from '@/lib/actions/sessions';

export function useConfirmSession() {
  const invalidate = useInvalidate();

  return useMutation({
    mutationFn: (sessionId: string) => confirmSession(sessionId),
    onSuccess: (result) => {
      if (!result.ok) return;
      invalidate.sessions();
      invalidate.dashboard();
      invalidate.achievements();
    },
  });
}
