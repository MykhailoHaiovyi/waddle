'use client';

import { MatchCardSkeleton } from '@/components/matches/match-card-skeleton';

import { useRequests } from '@/hooks/matches/use-requests';

import { IncomingRequests } from './incoming-requests';

function RequestsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 3 }, (_, i) => (
        <MatchCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function RequestsPageClient() {
  const { data: requests, isLoading } = useRequests();

  if (isLoading) return <RequestsSkeleton />;

  if (!requests || requests.length === 0) {
    return (
      <p className="py-12 text-center text-text-dim">
        No incoming requests yet. Check back later!
      </p>
    );
  }

  return <IncomingRequests requests={requests} />;
}
