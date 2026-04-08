'use client';

import { useEffect } from 'react';

import { useSession } from 'next-auth/react';
import { toast } from 'sonner';

import { MatchCard } from '@/components/matches/match-card';
import { MatchCardSkeleton } from '@/components/matches/match-card-skeleton';
import { MatchFiltersBar } from '@/components/matches/match-filters';
import { Button } from '@/components/ui/button';

import { useSendPartnerRequest } from '@/hooks/partners/use-send-partner-request';
import { useInvalidate } from '@/hooks/shared/use-invalidate';

import type { MatchFilters } from '@/lib/validations/filters';

import type { Match } from '@/types';

import { usePresenceStore } from '@/store/presence-store';

type DiscoverBrowserProps = {
  matches: Match[];
  totalCount: number;
  filters: MatchFilters;
  onFiltersChange: (filters: MatchFilters) => void;
  onLoadMore: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isContentLoading: boolean;
};

export function DiscoverBrowser({
  matches,
  totalCount,
  filters,
  onFiltersChange,
  onLoadMore,
  hasNextPage,
  isFetchingNextPage,
  isContentLoading,
}: DiscoverBrowserProps) {
  const { data: session } = useSession();
  const { joinRoom, leaveRoom } = usePresenceStore();

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;
    joinRoom('matching', userId);
    return () => leaveRoom('matching');
  }, [session?.user?.id, joinRoom, leaveRoom]);

  const sendRequest = useSendPartnerRequest();
  const invalidate = useInvalidate();

  async function handleSimulateRequest(senderId: string) {
    const { simulateIncomingRequest } = await import(
      '@/lib/actions/partner-requests'
    );
    const result = await simulateIncomingRequest(senderId);
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    await Promise.all([
      invalidate.requests(),
      invalidate.matches(),
      invalidate.partners(),
    ]);
  }

  async function handleConnect(id: string, _score: number) {
    const result = await sendRequest.mutateAsync(id);
    if (!result.ok) {
      toast.error(result.error.message);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <MatchFiltersBar filters={filters} onFiltersChange={onFiltersChange} />

      {isContentLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }, (_, i) => (
            <MatchCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <>
          {matches.length === 0 ? (
            <p className="py-12 text-center text-text-dim">
              No matches found. Try adjusting your filters.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {matches.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  onConnect={handleConnect}
                  onSimulateRequest={
                    process.env.NODE_ENV === 'development'
                      ? handleSimulateRequest
                      : undefined
                  }
                />
              ))}
            </div>
          )}

          {hasNextPage && (
            <Button
              variant="outline"
              className="self-center"
              onClick={onLoadMore}
              disabled={isFetchingNextPage}
            >
              {isFetchingNextPage ? 'Loading…' : 'Load more'}
            </Button>
          )}

          {matches.length > 0 && (
            <p className="text-center text-xs text-text-muted">
              Showing {matches.length} of {totalCount} matches
            </p>
          )}
        </>
      )}
    </div>
  );
}
