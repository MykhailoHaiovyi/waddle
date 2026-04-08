'use client';

import { useMutation } from '@tanstack/react-query';

import { useInvalidate } from '@/hooks/shared/use-invalidate';

import { acceptRequest, declineRequest } from '@/lib/actions/partnerships';

export function useAcceptRequest() {
  const invalidate = useInvalidate();

  return useMutation({
    mutationFn: (requestId: string) => acceptRequest(requestId),
    onSuccess: (result) => {
      if (!result.ok) return;
      invalidate.requests();
      invalidate.matches();
      invalidate.partners();
      invalidate.achievements();
    },
  });
}

export function useDeclineRequest() {
  const invalidate = useInvalidate();

  return useMutation({
    mutationFn: (requestId: string) => declineRequest(requestId),
    onSuccess: (result) => {
      if (!result.ok) return;
      invalidate.requests();
      invalidate.matches();
    },
  });
}
