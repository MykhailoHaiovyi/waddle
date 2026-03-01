'use client';

import { useMemo, useState, useTransition } from 'react';
import { IncomingRequests } from '@/components/matches/incoming-requests';
import { MatchCard } from '@/components/matches/match-card';
import { MatchFiltersBar } from '@/components/matches/match-filters';
import { Button } from '@/components/ui/button';
import {
  sendPartnerRequest,
  // simulateIncomingRequest,
} from '@/lib/actions/partner-request';
import type { MatchFilters } from '@/lib/validations/filters';
import type { IncomingRequest, Match } from '@/types';

type MatchesBrowserProps = {
  matches: Match[];
  incomingRequests: IncomingRequest[];
};

const PAGE_SIZE = 5;

export function MatchesBrowser({
  matches,
  incomingRequests,
}: MatchesBrowserProps) {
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

  function handleConnect(id: string) {
    setConnectingId(id);
    startTransition(async () => {
      await sendPartnerRequest(id);
      setConnectingId(null);
    });
  }

  // function handleSimulateRequest(id: string) {
  //   startTransition(async () => {
  //     await simulateIncomingRequest(id);
  //   });
  // }

  return (
    <div className="flex flex-col gap-4">
      {incomingRequests.length > 0 && (
        <IncomingRequests requests={incomingRequests} />
      )}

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
              // onSimulateRequest={handleSimulateRequest}
              isConnecting={isPending && connectingId === match.id}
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
