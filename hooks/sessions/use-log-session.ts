'use client';

import { useMutation } from '@tanstack/react-query';

import { useInvalidate } from '@/hooks/shared/use-invalidate';

import { logSession } from '@/lib/actions/sessions';

import type { SessionFormData } from '@/types/sessions';

export function useLogSession() {
  const invalidate = useInvalidate();

  return useMutation({
    mutationFn: (data: SessionFormData) => logSession(data),
    onSuccess: (result) => {
      if (!result.ok) return;
      invalidate.sessions();
      invalidate.dashboard();
    },
  });
}
