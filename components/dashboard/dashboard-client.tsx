'use client';

import { useDashboardStats } from '@/hooks/use-dashboard';
import { useSuggestedMatches } from '@/hooks/use-matches';
import { useRecentSessions } from '@/hooks/use-sessions';

import { AchievementsPreview } from './achievements-preview';
import { ActivityFeed } from './activity-timeline';
import { DashboardSkeleton } from './dashboard-skeleton';
import { StatCard } from './stat-card';
import { StatusBanner } from './status-banner';
import { StreakWidget } from './streak-calendar';
import { SuggestedMatches } from './suggested-matches';

export function DashboardClient() {
  const stats = useDashboardStats();
  const recent = useRecentSessions();
  const suggested = useSuggestedMatches();

  if (stats.isLoading || recent.isLoading || suggested.isLoading) {
    return <DashboardSkeleton />;
  }

  const s = stats.data;
  if (!s) return null;

  const viewerAtCapacity = s.activePartners >= s.maxPartners;

  return (
    <div className="flex flex-col gap-4">
      {/* Status banner — full width */}
      <StatusBanner
        isLooking={s.isLooking}
        activePartners={s.activePartners}
        maxPartners={s.maxPartners}
      />

      {/* Stats row — full width, 3 columns */}
      <div className="grid grid-cols-3 gap-2.5 md:gap-4 lg:gap-5">
        <StatCard
          label="Streak"
          value={s.streak}
          subtext={`Best: ${Math.max(s.longestStreak ?? 0, s.streak)}`}
          color="text-teal"
          emoji="🔥"
        />
        <StatCard
          label="Sessions"
          value={s.totalSessions}
          subtext={`${s.totalSessions} total`}
          color="text-duck-blue"
        />
        <StatCard
          label="Partners"
          value={s.activePartners}
          subtext="Active now"
          color="text-coral"
        />
      </div>

      {/* Achievements quick-access — mobile only (sidebar handles desktop) */}
      <div className="lg:hidden">
        <AchievementsPreview />
      </div>

      {/* Two-column grid: streak+activity (left), matches (right) */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 md:gap-4.5 lg:gap-5">
        {/* Left column */}
        <div className="flex flex-col gap-4">
          <div>
            <div className="mb-3.5">
              <h3 className="font-bold md:text-sm">Weekly Streak</h3>
              <p className="mt-0.5 text-xs text-text-muted md:text-[11px]">
                Log a session each day
              </p>
            </div>
            <StreakWidget calendar={s.calendar} xp={s.xp} />
          </div>

          <ActivityFeed sessions={recent.data?.sessions ?? []} />
        </div>

        {/* Right column */}
        <SuggestedMatches
          matches={suggested.data ?? []}
          viewerAtCapacity={viewerAtCapacity}
        />
      </div>
    </div>
  );
}
