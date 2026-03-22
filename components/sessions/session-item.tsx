import { Check, Clock, X } from 'lucide-react';

import { cn, formatRelativeTime, initials } from '@/lib/utils';

import type { SessionRow } from '@/types/sessions';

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

interface SessionItemProps {
  session: SessionRow;
  isLast: boolean;
}

export function SessionItem({ session: s, isLast }: SessionItemProps) {
  const colorClass =
    AVATAR_COLORS[hashName(s.partnerName) % AVATAR_COLORS.length];

  return (
    <div
      className={cn(
        'flex items-center gap-3 overflow-hidden px-4.5 py-3',
        !isLast && 'border-b border-border',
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
}
