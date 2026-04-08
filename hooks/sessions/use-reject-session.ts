'use client';

import { useMutation } from '@tanstack/react-query';

import { useInvalidate } from '@/hooks/shared/use-invalidate';

import { rejectSession } from '@/lib/actions/sessions';

export function useRejectSession() {
  const invalidate = useInvalidate();

  return useMutation({
    mutationFn: (sessionId: string) => rejectSession(sessionId),
    onSuccess: (result) => {
      if (!result.ok) return;
      invalidate.sessions();
    },
  });
}
