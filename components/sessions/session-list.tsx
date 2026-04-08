'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';

import {
  usePendingConfirmations,
  useSessions,
} from '@/hooks/sessions/use-sessions';

import { cn } from '@/lib/utils';

import { SessionConfirmationBanner } from './session-confirmation-banner';
import { SessionItem } from './session-item';
import { SessionListSkeleton } from './session-list-skeleton';

type Filter = 'all' | 'pending' | 'confirmed';

const FILTER_LABELS: Record<Filter, string> = {
  all: 'All',
  pending: 'Pending',
  confirmed: 'Confirmed',
};

export function SessionList() {
  const [filter, setFilter] = useState<Filter>('all');
  const { data: pending = [] } = usePendingConfirmations();

  const statusParam =
    filter === 'all'
      ? undefined
      : (filter.toUpperCase() as 'PENDING' | 'CONFIRMED');

  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useSessions(statusParam);

  const sessions = data?.pages.flatMap((p) => p.sessions) ?? [];
  const totalCount = data?.pages[0]?.totalCount ?? 0;

  return (
    <div>
      <SessionConfirmationBanner />

      <div className="mb-3 flex items-center justify-between">
        <div className="flex gap-1">
          {(['all', 'pending', 'confirmed'] as Filter[]).map((tab) => (
            <Button
              key={tab}
              variant="ghost"
              size="sm"
              onClick={() => setFilter(tab)}
              className={cn(
                'h-auto gap-1 px-3 py-1.5 text-sm sm:px-2.5 sm:py-1 sm:text-xs',
                filter === tab
                  ? 'bg-teal/10 text-teal hover:bg-teal/20 hover:text-teal'
                  : 'text-text-muted',
              )}
            >
              {FILTER_LABELS[tab]}
              {tab === 'pending' && pending.length > 0 && (
                <span className="h-1.5 w-1.5 rounded-full bg-warning" />
              )}
            </Button>
          ))}
        </div>
        <span className="text-sm text-text-muted">
          {!isLoading && `${totalCount} total`}
        </span>
      </div>

      {isLoading ? (
        <SessionListSkeleton />
      ) : sessions.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface p-6 text-center text-sm text-text-muted">
          {filter === 'all' &&
            'No sessions logged yet. Log your first session to start your streak.'}
          {filter === 'pending' && 'No pending sessions.'}
          {filter === 'confirmed' && 'No confirmed sessions yet.'}
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-surface">
          {sessions.map((s, i) => (
            <SessionItem
              key={s.id}
              session={s}
              isLast={i === sessions.length - 1}
            />
          ))}
        </div>
      )}

      {hasNextPage && (
        <Button
          variant="outline"
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
          className="mt-3 w-full cursor-pointer"
        >
          {isFetchingNextPage ? 'Loading...' : 'Load more'}
        </Button>
      )}
    </div>
  );
}
