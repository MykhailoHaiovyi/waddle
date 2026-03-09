import { useQuery } from '@tanstack/react-query';

import {
  getAchievementsPageData,
  getAchievementsPreviewData,
} from '@/lib/actions/achievements';

// Badges only change when the user logs sessions, accepts a partner request,
// or updates their profile — all infrequent. 5 min keeps the cache warm
// across typical session lengths without hammering the DB.
const STALE_TIME = 5 * 60 * 1000;

export const achievementsKey = ['achievements'] as const;

export function useAchievements() {
  return useQuery({
    queryKey: achievementsKey,
    queryFn: getAchievementsPageData,
    staleTime: STALE_TIME,
  });
}

// ─── Preview (lightweight — mobile dashboard card) ─────────────

export const achievementsPreviewKey = ['achievements-preview'] as const;

export function useAchievementsPreview() {
  return useQuery({
    queryKey: achievementsPreviewKey,
    queryFn: getAchievementsPreviewData,
    staleTime: STALE_TIME,
  });
}
