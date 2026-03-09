'use client';

import Link from 'next/link';

import { ChevronRight, Trophy } from 'lucide-react';

import { useQueryClient } from '@tanstack/react-query';

import {
  achievementsKey,
  useAchievementsPreview,
} from '@/hooks/use-achievements';
import { getAchievementsPageData } from '@/lib/actions/achievements';
import { XP_PER_LEVEL } from '@/lib/constants';
import { BADGES } from '@/lib/constants/achievements';

const TOTAL_BADGES = BADGES.length;

export function AchievementsPreview() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useAchievementsPreview();

  const prefetch = () => {
    queryClient.prefetchQuery({
      queryKey: achievementsKey,
      queryFn: getAchievementsPageData,
      staleTime: 5 * 60 * 1000, // same as useAchievements
    });
  };

  if (isLoading) {
    return (
      <div className="animate-pulse rounded-lg border border-border bg-surface p-4">
        <div className="mb-3 h-4 w-28 rounded bg-surface2" />
        <div className="mb-2.5 flex items-end gap-2.5">
          <div className="h-8 w-10 rounded bg-surface2" />
          <div className="h-3.5 w-32 rounded bg-surface2" />
        </div>
        <div className="h-1.5 w-full rounded bg-surface2" />
      </div>
    );
  }

  if (!data) return null;

  const { level, xp, earnedCount } = data;
  const xpInLevel = xp % XP_PER_LEVEL;
  const progressPercent = (xpInLevel / XP_PER_LEVEL) * 100;

  return (
    <Link
      href="/achievements"
      onTouchStart={prefetch}
      className="block rounded-lg border border-border bg-surface p-4 transition-colors hover:border-teal-border active:bg-surface2"
    >
      {/* Header row */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-teal" />
          <span className="text-sm font-semibold">Achievements</span>
        </div>
        <div className="flex items-center gap-0.5 text-xs text-text-muted">
          <span>
            {earnedCount}/{TOTAL_BADGES} badges
          </span>
          <ChevronRight className="h-3.5 w-3.5" />
        </div>
      </div>

      {/* Level + XP label */}
      <div className="mb-2.5 flex items-end gap-2.5">
        <span className="text-3xl font-extrabold leading-none text-teal">
          {level}
        </span>
        <span className="pb-0.5 text-xs text-text-muted">
          Level · {xpInLevel} / {XP_PER_LEVEL} XP
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 overflow-hidden rounded-sm bg-surface2">
        <div
          className="h-full rounded-sm bg-linear-to-r from-teal to-duck-blue transition-all"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <p className="mt-2 text-xs text-text-muted">
        {XP_PER_LEVEL - xpInLevel} XP to level {level + 1}
      </p>
    </Link>
  );
}
