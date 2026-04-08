'use client';

import { lazy, Suspense } from 'react';

import { Skeleton } from '@/components/ui/skeleton';

import { useDashboardStats } from '@/hooks/dashboard/use-dashboard';
import { useSuggestedMatches } from '@/hooks/matches/use-matches';
import { useRecentSessions } from '@/hooks/sessions/use-sessions';

import { DashboardSkeleton } from './dashboard-skeleton';
import { InstallHint } from './install-hint';
import { NotificationPrompt } from './notification-prompt';
import { StatCard } from './stat-card';
import { StatusBanner } from './status-banner';
import { StreakWidget } from './streak-calendar';

const AchievementsPreview = lazy(() =>
  import('./achievements-preview').then((m) => ({
    default: m.AchievementsPreview,
  })),
);
const ActivityFeed = lazy(() =>
  import('./activity-timeline').then((m) => ({ default: m.ActivityFeed })),
);
const SuggestedMatches = lazy(() =>
  import('./suggested-matches').then((m) => ({ default: m.SuggestedMatches })),
);

export function DashboardClient() {
  const { data: s, isLoading: statsLoading } = useDashboardStats();
  const recent = useRecentSessions();
  const suggested = useSuggestedMatches();

  if (statsLoading) return <DashboardSkeleton />;
  if (!s) return null;

  const viewerAtCapacity = s.activePartners >= s.maxPartners;

  return (
    <div className="flex flex-col gap-4">
      <InstallHint />
      <NotificationPrompt />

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
          subtext="Confirmed"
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
        <Suspense fallback={<Skeleton className="h-16 rounded-lg" />}>
          <AchievementsPreview />
        </Suspense>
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

          {recent.isLoading ? (
            <Skeleton className="h-50 rounded-lg" />
          ) : (
            <Suspense fallback={<Skeleton className="h-50 rounded-lg" />}>
              <ActivityFeed sessions={recent.data?.sessions ?? []} />
            </Suspense>
          )}
        </div>

        {/* Right column */}
        {suggested.isLoading ? (
          <Skeleton className="h-90 rounded-lg" />
        ) : (
          <Suspense fallback={<Skeleton className="h-90 rounded-lg" />}>
            <SuggestedMatches
              matches={suggested.data ?? []}
              viewerAtCapacity={viewerAtCapacity}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
