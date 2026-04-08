'use client';

import { useMutation } from '@tanstack/react-query';

import { useInvalidate } from '@/hooks/shared/use-invalidate';

import { sendPartnerRequest } from '@/lib/actions/partner-requests';

export function useSendPartnerRequest() {
  const invalidate = useInvalidate();

  return useMutation({
    mutationFn: (receiverId: string) => sendPartnerRequest(receiverId),
    onSuccess: (result) => {
      if (!result.ok) return;
      invalidate.requests();
      invalidate.matches();
      if (result.data.autoMatched) {
        invalidate.partners();
        invalidate.dashboard();
      }
    },
  });
}
