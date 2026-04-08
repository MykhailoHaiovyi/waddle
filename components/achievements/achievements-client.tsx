'use client';

import { Skeleton } from '@/components/ui/skeleton';

import { useAchievements } from '@/hooks/achievements/use-achievements';

import { BADGE_CATEGORY_ORDER, BADGES } from '@/lib/constants';

import { AchievementsGrid } from './achievements-grid';
import { AchievementsStats } from './achievements-stats';
import { LevelProgress } from './level-progress';

export function AchievementsClient() {
  const { data, isLoading } = useAchievements();

  if (isLoading) return <AchievementsSkeleton />;
  if (!data) return null;

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <LevelProgress xp={data.xp} level={data.level} />
      <AchievementsStats
        earnedCount={data.earnedCount}
        streak={data.streak}
        totalSessions={data.totalSessions}
      />
      <AchievementsGrid badges={data.badges} />
    </div>
  );
}

function AchievementsSkeleton() {
  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {/* Level progress */}
      <Skeleton className="h-24 rounded-lg" />

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2.5 md:gap-4">
        <Skeleton className="h-16 rounded-lg" />
        <Skeleton className="h-16 rounded-lg" />
        <Skeleton className="h-16 rounded-lg" />
      </div>

      {/* Badge grid — mirrors real layout so there's no reflow on load */}
      <div className="flex flex-col gap-6">
        {BADGE_CATEGORY_ORDER.map((category) => {
          const count = BADGES.filter((b) => b.category === category).length;
          return (
            <div key={category}>
              <Skeleton className="mb-3 h-4 w-28 rounded" />
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                {Array.from({ length: count }).map((_, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton items
                  <Skeleton key={i} className="h-28 rounded-lg" />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
