import { BADGES } from '@/lib/constants';
import type { AchievementsPageData } from '@/types';

type AchievementsStatsProps = Pick<
  AchievementsPageData,
  'earnedCount' | 'streak' | 'totalSessions'
>;

export function AchievementsStats({
  earnedCount,
  streak,
  totalSessions,
}: AchievementsStatsProps) {
  const total = BADGES.length;

  return (
    <div className="grid grid-cols-3 gap-2.5 md:gap-4">
      <div className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-3.5">
        <span className="text-[22px] font-extrabold leading-none text-duck-blue">
          {earnedCount}
          <span className="text-sm font-medium text-text-muted">
            /{total}
          </span>
        </span>
        <span className="text-[11px] uppercase tracking-wider text-text-muted">
          Badges earned
        </span>
      </div>

      <div className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-3.5">
        <span className="text-[22px] font-extrabold leading-none text-coral">
          {streak}
        </span>
        <span className="text-[11px] uppercase tracking-wider text-text-muted">
          Day streak 🔥
        </span>
      </div>

      <div className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-3.5">
        <span className="text-[22px] font-extrabold leading-none text-teal">
          {totalSessions}
        </span>
        <span className="text-[11px] uppercase tracking-wider text-text-muted">
          Sessions
        </span>
      </div>
    </div>
  );
}
