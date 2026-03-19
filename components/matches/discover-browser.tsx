'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';

import { useSession } from 'next-auth/react';
import { toast } from 'sonner';

import { MatchCard } from '@/components/matches/match-card';
import { MatchFiltersBar } from '@/components/matches/match-filters';
import { Button } from '@/components/ui/button';

import { useInvalidate } from '@/hooks/use-invalidate';

import {
  sendPartnerRequest,
  simulateIncomingRequest,
} from '@/lib/actions/partner-requests';
import type { MatchFilters } from '@/lib/validations/filters';

import type { Match } from '@/types';

import { usePresenceStore } from '@/store/presence-store';

type DiscoverBrowserProps = {
  matches: Match[];
};

const PAGE_SIZE = 5;

export function DiscoverBrowser({ matches }: DiscoverBrowserProps) {
  const { data: session } = useSession();
  const { joinRoom, leaveRoom } = usePresenceStore();

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;
    joinRoom('matching', userId);
    return () => leaveRoom('matching');
  }, [session?.user?.id, joinRoom, leaveRoom]);

  const invalidate = useInvalidate();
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
      const result = await simulateIncomingRequest(senderId);
      if ('error' in result) {
        toast.error(result.error);
        return;
      }
      await Promise.all([
        invalidate.requests(),
        invalidate.matches(),
        invalidate.partners(),
      ]);
    });
  }

  function handleConnect(id: string, _score: number) {
    setConnectingId(id);
    startTransition(async () => {
      const result = await sendPartnerRequest(id);
      setConnectingId(null);
      if ('error' in result) {
        toast.error(result.error);
        if (result.code === 'SENDER_AT_MAX_PARTNERS') {
          await invalidate.dashboard();
        }
        return;
      }
      await Promise.all([
        invalidate.requests(),
        invalidate.matches(),
        ...('autoMatched' in result && result.autoMatched
          ? [invalidate.partners(), invalidate.dashboard()]
          : []),
      ]);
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
