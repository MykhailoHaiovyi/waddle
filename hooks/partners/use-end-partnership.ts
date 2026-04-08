'use client';

import { useMutation } from '@tanstack/react-query';

import { useInvalidate } from '@/hooks/shared/use-invalidate';

import { endPartnership } from '@/lib/actions/partnerships';

export function useEndPartnership() {
  const invalidate = useInvalidate();

  return useMutation({
    mutationFn: (partnershipId: string) => endPartnership(partnershipId),
    onSuccess: (result) => {
      if (!result.ok) return;
      invalidate.partners();
      invalidate.matches();
      invalidate.dashboard();
    },
  });
}
