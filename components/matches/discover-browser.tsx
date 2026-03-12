'use client';

import { useMemo, useState, useTransition } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { MatchCard } from '@/components/matches/match-card';
import { MatchFiltersBar } from '@/components/matches/match-filters';
import { Button } from '@/components/ui/button';

import { activePartnersQueryKey } from '@/hooks/use-active-partners';
import { matchesQueryKey } from '@/hooks/use-matches';
import { requestCountQueryKey, requestsQueryKey } from '@/hooks/use-requests';

import { sendRequest } from '@/lib/actions/matches';
import { simulateIncomingRequest } from '@/lib/actions/partner-request';
import type { MatchFilters } from '@/lib/validations/filters';

import type { Match } from '@/types';

type DiscoverBrowserProps = {
  matches: Match[];
};

const PAGE_SIZE = 5;

export function DiscoverBrowser({ matches }: DiscoverBrowserProps) {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<MatchFilters>({
    experience: 'ALL',
    timezone: 'ALL',
    goal: 'ALL',
  });
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [skippedIds, setSkippedIds] = useState<Set<string>>(new Set());
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    return matches.filter((m) => {
      if (skippedIds.has(m.id)) return false;
      if (filters.experience !== 'ALL' && m.experience !== filters.experience)
        return false;
      if (filters.timezone !== 'ALL' && m.timezone !== filters.timezone)
        return false;
      if (
        filters.goal !== 'ALL' &&
        !m.goals.some((g) => g.goal === filters.goal)
      )
        return false;
      return true;
    });
  }, [matches, filters, skippedIds]);

  const visible = filtered.slice(0, visibleCount);
  const remaining = filtered.length - visible.length;

  function handleFiltersChange(next: MatchFilters) {
    setFilters(next);
    setVisibleCount(PAGE_SIZE);
  }

  function handleSkip(id: string) {
    setSkippedIds((prev) => new Set(prev).add(id));
  }

  function handleSimulateRequest(senderId: string) {
    startTransition(async () => {
      await simulateIncomingRequest(senderId);
      queryClient.invalidateQueries({ queryKey: requestsQueryKey });
      queryClient.invalidateQueries({ queryKey: requestCountQueryKey });
      queryClient.invalidateQueries({ queryKey: matchesQueryKey });
      queryClient.invalidateQueries({ queryKey: activePartnersQueryKey });
    });
  }

  function handleConnect(id: string, score: number) {
    setConnectingId(id);
    startTransition(async () => {
      await sendRequest(id, score);
      setConnectingId(null);
      queryClient.invalidateQueries({ queryKey: matchesQueryKey });
      queryClient.invalidateQueries({ queryKey: requestsQueryKey });
      queryClient.invalidateQueries({ queryKey: requestCountQueryKey });
      queryClient.invalidateQueries({ queryKey: activePartnersQueryKey });
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <MatchFiltersBar
        filters={filters}
        onFiltersChange={handleFiltersChange}
      />

      {visible.length === 0 ? (
        <p className="py-12 text-center text-text-dim">
          No matches found. Try adjusting your filters.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {visible.map((match) => (
            <MatchCard
              key={match.id}
              match={match}
              onConnect={handleConnect}
              onSkip={handleSkip}
              isConnecting={isPending && connectingId === match.id}
              onSimulateRequest={
                process.env.NODE_ENV === 'development'
                  ? handleSimulateRequest
                  : undefined
              }
            />
          ))}
        </div>
      )}

      {remaining > 0 && (
        <Button
          variant="outline"
          className="self-center"
          onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
        >
          Load more ({remaining} remaining)
        </Button>
      )}

      {filtered.length > 0 && (
        <p className="text-center text-xs text-text-muted">
          Showing {Math.min(visibleCount, filtered.length)} of {filtered.length}{' '}
          matches
        </p>
      )}
    </div>
  );
}
