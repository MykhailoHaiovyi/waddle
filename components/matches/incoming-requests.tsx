'use client';

import { useState } from 'react';

import { toast } from 'sonner';

import { IncomingRequestCard } from '@/components/matches/incoming-request-card';

import { useInvalidate } from '@/hooks/use-invalidate';

import { acceptRequest, declineRequest } from '@/lib/actions/partnerships';

import type { IncomingRequest } from '@/types';

type IncomingRequestsProps = {
  requests: IncomingRequest[];
};

export function IncomingRequests({ requests }: IncomingRequestsProps) {
  const invalidate = useInvalidate();
  const [visibleRequests, setVisibleRequests] = useState(requests);

  if (visibleRequests.length === 0) return null;

  async function handleRespond(
    requestId: string,
    action: 'ACCEPTED' | 'DECLINED',
  ) {
    const result =
      action === 'ACCEPTED'
        ? await acceptRequest(requestId)
        : await declineRequest(requestId);
    if ('error' in result) {
      toast.error(result.error ?? 'Failed to respond to request');
      return;
    }
    setVisibleRequests((prev) => prev.filter((r) => r.id !== requestId));
    invalidate.requests();
    invalidate.matches();
    if (action === 'ACCEPTED') {
      invalidate.partners();
      invalidate.achievements();
    }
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
