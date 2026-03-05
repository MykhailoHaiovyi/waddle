'use client';

import { DateTime } from 'luxon';
import { Button } from '@/components/ui/button';
import { useSessions } from '@/hooks/use-sessions';
import { cn } from '@/lib/utils';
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

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatRelativeTime(isoDate: string): string {
  const dt = DateTime.fromISO(isoDate);
  return dt.toRelative() ?? dt.toFormat('MMM d');
}

export function SessionList() {
  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useSessions();

  if (isLoading) return <SessionListSkeleton />;

  const sessions = data?.pages.flatMap((p) => p.sessions) ?? [];
  const totalCount = data?.pages[0]?.totalCount ?? 0;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-bold">All Sessions</p>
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
                  'flex items-center gap-3 px-4.5 py-3',
                  i < sessions.length - 1 && 'border-b border-border',
                )}
              >
                <div
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    colorClass,
                  )}
                >
                  {getInitials(s.partnerName)}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">
                    {s.description || SESSION_TYPE_LABELS[s.type]}
                  </p>
                  <p className="text-[11px] text-text-muted">
                    with {s.partnerName} · {formatRelativeTime(s.createdAt)} ·{' '}
                    {s.durationMins} min
                  </p>
                </div>

                <span className="shrink-0 text-[11px] text-teal">
                  +{s.xpEarned} XP
                </span>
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
