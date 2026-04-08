'use client';

import Link from 'next/link';

import { Check, Clock, X } from 'lucide-react';

import { buttonVariants } from '@/components/ui/button';

import { sessionsPrefetchConfig } from '@/hooks/sessions/use-sessions';
import { useNavPrefetch } from '@/hooks/ui/use-nav-prefetch';

import { cn, formatRelativeTime } from '@/lib/utils';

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
            {sessions.map((s, i) => {
              const isPending = s.status === 'PENDING';
              const isRejected = s.status === 'REJECTED';

              return (
                <div key={s.id} className="relative flex gap-3 pb-4 last:pb-0">
                  {/* Connecting line */}
                  {i < sessions.length - 1 && (
                    <div className="absolute left-3.5 top-8 bottom-0 w-px bg-border md:left-3 md:top-7" />
                  )}

                  {/* Timeline dot */}
                  <div
                    className={cn(
                      'z-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs md:h-6.5 md:w-6.5',
                      isPending &&
                        'border-warning/30 bg-warning/10 text-warning',
                      isRejected && 'border-coral/30 bg-coral/10 text-coral',
                      !isPending &&
                        !isRejected &&
                        'border-teal-border bg-teal-bg text-teal',
                    )}
                  >
                    {isPending && <Clock size={12} />}
                    {isRejected && <X size={12} />}
                    {!isPending && !isRejected && <Check size={12} />}
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1 pt-1">
                    <p className="truncate text-sm font-semibold md:text-[13px]">
                      {SESSION_TYPE_LABELS[s.type] ?? s.type} with{' '}
                      {s.partnerName}
                    </p>

                    {s.description && (
                      <p
                        className="mt-0.5 truncate text-[13px] leading-relaxed text-text-muted md:text-xs"
                        title={s.description}
                      >
                        {s.description}
                      </p>
                    )}

                    <p className="mt-1 text-xs text-text-muted md:text-[10px]">
                      {s.loggedByMe ? 'You' : s.partnerName} ·{' '}
                      {formatRelativeTime(s.createdAt)} · {s.durationMins} min
                      {s.status === 'CONFIRMED' && (
                        <span className="ml-1.5 text-teal">
                          +{s.xpEarned} XP
                        </span>
                      )}
                    </p>
                    {s.status === 'PENDING' && (
                      <p className="text-[10px] text-warning">
                        awaiting confirmation
                      </p>
                    )}
                    {s.status === 'REJECTED' && (
                      <p className="text-[10px] text-coral">rejected</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
