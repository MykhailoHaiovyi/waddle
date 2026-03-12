import { cn } from '@/lib/utils';

import type { BadgeWithEarned } from '@/types';

type BadgeItemProps = {
  badge: BadgeWithEarned;
};

export function BadgeItem({ badge }: BadgeItemProps) {
  const earned = badge.earnedAt !== null;

  const earnedDate = earned
    ? new Date(badge.earnedAt as string).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-lg border p-3.5 transition-colors',
        earned
          ? 'border-teal-border bg-teal-bg'
          : 'border-border bg-surface opacity-50',
      )}
    >
      <span className={cn('text-2xl leading-none', !earned && 'grayscale')}>
        {badge.emoji}
      </span>

      <div className="flex flex-col gap-0.5">
        <span
          className={cn(
            'text-sm font-bold leading-tight',
            earned ? 'text-foreground' : 'text-text-muted',
          )}
        >
          {badge.name}
        </span>
        <span className="text-xs text-text-muted leading-snug">
          {badge.description}
        </span>
      </div>

      <span
        className={cn(
          'mt-auto text-[11px] font-medium',
          earned ? 'text-teal' : 'text-text-dim',
        )}
      >
        {earned ? `Earned ${earnedDate}` : 'Locked'}
      </span>
    </div>
  );
}
