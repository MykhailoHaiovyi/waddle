'use client';

import { useState } from 'react';

import { Check, Clock, X } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useInvalidate } from '@/hooks/use-invalidate';
import { usePendingConfirmations, useSessions } from '@/hooks/use-sessions';

import { confirmSession, rejectSession } from '@/lib/actions/sessions';
import { cn, formatRelativeTime, initials } from '@/lib/utils';

import { SessionListSkeleton } from './session-list-skeleton';

const SESSION_TYPE_LABELS: Record<string, string> = {
  CHECKIN: 'Check-in',
  CODE_REVIEW: 'Code review',
  LEARNING: 'Learning',
  PAIR_PROGRAMMING: 'Pair programming',
};

const AVATAR_COLORS = [
  'bg-duck-blue-bg text-duck-blue',
  'bg-teal-bg text-teal',
  'bg-coral/10 text-coral',
  'bg-warning/10 text-warning',
  'bg-purple-500/10 text-purple-400',
];

type Filter = 'all' | 'pending' | 'confirmed';

const FILTER_LABELS: Record<Filter, string> = {
  all: 'All',
  pending: 'Pending',
  confirmed: 'Confirmed',
};

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function ConfirmationBanner() {
  const invalidate = useInvalidate();
  const { data: pending = [] } = usePendingConfirmations();
  const [loadingId, setLoadingId] = useState<string | null>(null);

  if (pending.length === 0) return null;

  const invalidateAll = () =>
    Promise.all([invalidate.sessions(), invalidate.dashboard()]);

  const handleConfirm = async (id: string) => {
    setLoadingId(id);
    await confirmSession(id);
    setLoadingId(null);
    await invalidateAll();
  };

  const handleReject = async (id: string) => {
    setLoadingId(id);
    await rejectSession(id);
    setLoadingId(null);
    await invalidateAll();
  };

  return (
    <div className="mb-4 flex flex-col gap-2">
      {pending.map((item) => (
        <div
          key={item.id}
          className="flex flex-col gap-2 rounded-lg border border-warning/30 bg-warning/5 p-3"
        >
          <div className="flex items-start gap-2">
            <Clock size={14} className="mt-0.5 shrink-0 text-warning" />
            <p className="text-[13px]">
              <strong>{item.partnerName}</strong> logged a{' '}
              {item.description || SESSION_TYPE_LABELS[item.type]},{' '}
              {item.durationMins} min. Did this happen?
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleConfirm(item.id)}
              disabled={loadingId === item.id}
              className="flex items-center gap-1 rounded-md bg-teal/10 px-3 py-1.5 text-xs font-medium text-teal transition-opacity hover:bg-teal/20 disabled:opacity-50"
            >
              <Check size={12} />
              Confirm
            </button>
            <button
              type="button"
              onClick={() => handleReject(item.id)}
              disabled={loadingId === item.id}
              className="flex items-center gap-1 rounded-md bg-coral/10 px-3 py-1.5 text-xs font-medium text-coral transition-opacity hover:bg-coral/20 disabled:opacity-50"
            >
              <X size={12} />
              Not accurate
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function SessionList() {
  const [filter, setFilter] = useState<Filter>('all');
  const { data: pending = [] } = usePendingConfirmations();

  const statusParam =
    filter === 'all'
      ? undefined
      : (filter.toUpperCase() as 'PENDING' | 'CONFIRMED');

  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useSessions(statusParam);

  if (isLoading) return <SessionListSkeleton />;

  const sessions = data?.pages.flatMap((p) => p.sessions) ?? [];
  const totalCount = data?.pages[0]?.totalCount ?? 0;

  return (
    <div>
      <ConfirmationBanner />

      {/* Tab filter */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex gap-1">
          {(['all', 'pending', 'confirmed'] as Filter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={cn(
                'flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                filter === tab
                  ? 'bg-teal/10 text-teal'
                  : 'text-text-muted hover:bg-surface2',
              )}
            >
              {FILTER_LABELS[tab]}
              {tab === 'pending' && pending.length > 0 && (
                <span className="h-1.5 w-1.5 rounded-full bg-warning" />
              )}
            </button>
          ))}
        </div>
        <span className="text-sm text-text-muted">{totalCount} total</span>
      </div>

      {sessions.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface p-6 text-center text-sm text-text-muted">
          No sessions logged yet. Log your first session to start your streak.
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-surface">
          {sessions.map((s, i) => {
            const colorClass =
              AVATAR_COLORS[hashName(s.partnerName) % AVATAR_COLORS.length];
            return (
              <div
                key={s.id}
                className={cn(
                  'flex items-center gap-3 overflow-hidden px-4.5 py-3',
                  i < sessions.length - 1 && 'border-b border-border',
                )}
              >
                <div
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    colorClass,
                  )}
                >
                  {initials(s.partnerName)}
                </div>

                <div className="min-w-0 flex-1 overflow-hidden">
                  <p
                    className="truncate text-[13px] font-medium"
                    title={s.description || SESSION_TYPE_LABELS[s.type]}
                  >
                    {s.description || SESSION_TYPE_LABELS[s.type]}
                  </p>
                  <p className="text-[11px] text-text-muted">
                    {s.loggedByMe ? 'You' : s.partnerName} ·{' '}
                    {formatRelativeTime(s.createdAt)} · {s.durationMins} min
                  </p>
                  <div className="mt-0.5">
                    {s.status === 'PENDING' && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-warning">
                        <Clock size={10} />
                        awaiting confirmation
                      </span>
                    )}
                    {s.status === 'CONFIRMED' && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-teal">
                        <Check size={10} />
                        confirmed
                      </span>
                    )}
                    {s.status === 'REJECTED' && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-coral">
                        <X size={10} />
                        rejected
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0 text-[11px]">
                  {s.status === 'CONFIRMED' && (
                    <span className="text-teal">+{s.xpEarned} XP</span>
                  )}
                  {s.status === 'PENDING' && (
                    <span className="text-text-muted">+{s.xpEarned} XP</span>
                  )}
                </div>
              </div>
            );
          })}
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
