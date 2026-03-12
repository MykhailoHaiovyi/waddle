/**
 * Centralized route → prefetch query definitions.
 *
 * Each key matches a nav item `id` from `nav-items.ts`.
 * Values are passed directly to `useNavPrefetch` in navigation components.
 *
 * Rules:
 * - Prefetch every query that drives the page's initial render
 * - Reuse existing queryKey constants and queryFn from hooks — no logic duplication
 * - staleTime must match the consuming hook so cache is shared
 */

import { getDashboardStats } from '@/lib/actions/dashboard';
import { getMatches } from '@/lib/actions/matches';
import { getMyPartners } from '@/lib/actions/partnerships';
import { getProfile } from '@/lib/actions/profile';
import { getSessions, getActivePartners } from '@/lib/actions/sessions';
import { getAchievementsPageData, getAchievementsPreviewData } from '@/lib/actions/achievements';

import { achievementsKey, achievementsPreviewKey } from '@/hooks/use-achievements';
import { dashboardStatsKey } from '@/hooks/use-dashboard';
import { matchesQueryKey, suggestedMatchesKey } from '@/hooks/use-matches';
import { myPartnersKey } from '@/hooks/use-my-partners';
import { profileQueryKey } from '@/hooks/use-profile';
import { sessionsQueryKey, recentSessionsKey } from '@/hooks/use-sessions';
import { activePartnersQueryKey } from '@/hooks/use-active-partners';

import type { PrefetchConfig } from '@/hooks/use-nav-prefetch';

export const routeQueries: Record<string, PrefetchConfig | PrefetchConfig[]> = {
  dashboard: [
    {
      queryKey: dashboardStatsKey,
      queryFn: getDashboardStats,
      staleTime: 2 * 60 * 1000,
    },
    {
      queryKey: suggestedMatchesKey,
      queryFn: async () => {
        const matches = await getMatches();
        return matches.slice(0, 2);
      },
      staleTime: 5 * 60 * 1000,
    },
    {
      queryKey: recentSessionsKey,
      queryFn: () => getSessions(3, 0),
      staleTime: 2 * 60 * 1000,
    },
    {
      queryKey: achievementsPreviewKey,
      queryFn: getAchievementsPreviewData,
      staleTime: 5 * 60 * 1000,
    },
  ],

  // nav-items id is "discover" (href: /matches/discover)
  discover: {
    queryKey: matchesQueryKey,
    queryFn: getMatches,
    staleTime: 5 * 60 * 1000,
  },

  partner: {
    queryKey: myPartnersKey,
    queryFn: getMyPartners,
    staleTime: 30 * 1000,
  },

  sessions: [
    {
      type: 'infiniteQuery',
      queryKey: sessionsQueryKey,
      queryFn: ({ pageParam }) => getSessions(20, pageParam as number),
      staleTime: 30 * 1000,
      initialPageParam: 0,
    },
    {
      queryKey: activePartnersQueryKey,
      queryFn: getActivePartners,
      staleTime: 2 * 60 * 1000,
    },
  ],

  achievements: {
    queryKey: achievementsKey,
    queryFn: getAchievementsPageData,
    staleTime: 5 * 60 * 1000,
  },

  profile: {
    queryKey: profileQueryKey,
    queryFn: getProfile,
    staleTime: 30 * 1000,
  },

  // "account" route has no server queries to prefetch
};
