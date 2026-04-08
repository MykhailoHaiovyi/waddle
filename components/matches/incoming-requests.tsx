'use client';

import { useState } from 'react';

import { toast } from 'sonner';

import { IncomingRequestCard } from '@/components/matches/incoming-request-card';

import {
  useAcceptRequest,
  useDeclineRequest,
} from '@/hooks/partners/use-respond-to-request';

import type { IncomingRequest } from '@/types';

type IncomingRequestsProps = {
  requests: IncomingRequest[];
};

export function IncomingRequests({ requests }: IncomingRequestsProps) {
  const [visibleRequests, setVisibleRequests] = useState(requests);
  const acceptMutation = useAcceptRequest();
  const declineMutation = useDeclineRequest();

  if (visibleRequests.length === 0) return null;

  async function handleRespond(
    requestId: string,
    action: 'ACCEPTED' | 'DECLINED',
  ) {
    const result =
      action === 'ACCEPTED'
        ? await acceptMutation.mutateAsync(requestId)
        : await declineMutation.mutateAsync(requestId);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    setVisibleRequests((prev) => prev.filter((r) => r.id !== requestId));
  }

  return (
    <div className="flex flex-col gap-3">
      <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
        Incoming requests · {visibleRequests.length}
      </span>

      {visibleRequests.map((req) => (
        <IncomingRequestCard
          key={req.id}
          request={req}
          onRespond={handleRespond}
        />
      ))}
    </div>
  );
}
