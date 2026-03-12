'use client';

import Link from 'next/link';

import { DateTime } from 'luxon';

import { buttonVariants } from '@/components/ui/button';

import { useNavPrefetch } from '@/hooks/use-nav-prefetch';
import { sessionsPrefetchConfig } from '@/hooks/use-sessions';

import type { SessionRow } from '@/types/sessions';

const SESSION_TYPE_LABELS: Record<string, string> = {
  CHECKIN: 'Check-in',
  CODE_REVIEW: 'Code review',
  LEARNING: 'Learning',
  PAIR_PROGRAMMING: 'Pair programming',
};

type ActivityFeedProps = {
  sessions: SessionRow[];
};

function formatRelativeTime(isoDate: string): string {
  const dt = DateTime.fromISO(isoDate);
  return dt.toRelative() ?? dt.toFormat('MMM d');
}

export function ActivityFeed({ sessions }: ActivityFeedProps) {
  const getPrefetchProps = useNavPrefetch({
    sessions: sessionsPrefetchConfig,
  });

  return (
    <div>
      <div className="mb-3.5 flex items-center justify-between">
        <h3 className="font-bold md:text-sm">Recent Activity</h3>
        <Link
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
          href="/sessions"
          {...getPrefetchProps('sessions')}
        >
          See all
        </Link>
      </div>

      <div className="rounded-lg border border-border bg-surface p-4">
        {sessions.length === 0 ? (
          <p className="py-4 text-center text-sm text-text-muted">
            No sessions yet — log your first one.
          </p>
        ) : (
          <div className="flex flex-col">
            {sessions.map((s, i) => (
              <div key={s.id} className="relative flex gap-3 pb-4 last:pb-0">
                {/* Connecting line */}
                {i < sessions.length - 1 && (
                  <div className="absolute left-3.5 top-8 bottom-0 w-px bg-border md:left-3 md:top-7" />
                )}

                {/* Timeline dot */}
                <div className="z-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-teal-border bg-teal-bg text-xs text-teal md:h-6.5 md:w-6.5 md:text-[11px]">
                  ✓
                </div>

                {/* Content */}
                <div className="flex-1 pt-1">
                  <p className="text-sm font-semibold md:text-[13px]">
                    {SESSION_TYPE_LABELS[s.type] ?? s.type} with {s.partnerName}
                  </p>

                  {s.description && (
                    <p className="mt-0.5 text-[13px] leading-relaxed text-text-muted md:text-xs">
                      {s.description}
                    </p>
                  )}

                  <p className="mt-1 text-xs text-text-muted md:text-[10px]">
                    {formatRelativeTime(s.createdAt)} · {s.durationMins} min
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
