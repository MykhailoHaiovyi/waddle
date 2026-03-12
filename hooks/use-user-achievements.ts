'use client';

import { useQuery } from '@tanstack/react-query';

import { getUserAchievements } from '@/lib/actions/user-achievements';

import type { BadgeWithEarned } from '@/types';

const STALE_TIME = 5 * 60 * 1000;

export const userAchievementsKey = (userId: string) =>
  ['user-achievements', userId] as const;

export function userAchievementsPrefetchConfig(userId: string) {
  return {
    queryKey: userAchievementsKey(userId),
    queryFn: () => getUserAchievements(userId),
    staleTime: STALE_TIME,
  } as const;
}

export function useUserAchievements(userId: string) {
  return useQuery<BadgeWithEarned[] | null>({
    queryKey: userAchievementsKey(userId),
    queryFn: () => getUserAchievements(userId),
    staleTime: STALE_TIME,
  });
}
