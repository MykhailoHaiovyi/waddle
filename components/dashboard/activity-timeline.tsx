'use client';

import { DateTime } from 'luxon';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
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
  return (
    <div>
      <div className="mb-3.5 flex items-center justify-between">
        <h3 className="text-sm font-bold">Recent Activity</h3>
        <Button variant="outline" size="sm" asChild>
          <Link href="/sessions">See all</Link>
        </Button>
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
                  <div className="absolute left-3 top-7 bottom-0 w-px bg-border" />
                )}

                {/* Timeline dot */}
                <div className="z-1 flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full border border-teal-border bg-teal-bg text-[11px] text-teal">
                  ✓
                </div>

                {/* Content */}
                <div className="flex-1 pt-0.5">
                  <p className="text-[13px] font-semibold">
                    {SESSION_TYPE_LABELS[s.type] ?? s.type} with {s.partnerName}
                  </p>

                  {s.description && (
                    <p className="mt-0.5 text-xs leading-relaxed text-text-muted">
                      {s.description}
                    </p>
                  )}

                  <p className="mt-1 text-[10px] text-text-muted">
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
