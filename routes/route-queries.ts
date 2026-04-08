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
import { getIncomingRequests } from '@/lib/actions/partner-requests';
import { getProfile } from '@/lib/actions/profile';
import { getSessions } from '@/lib/actions/sessions';
import { getAchievementsPreviewData } from '@/lib/actions/achievements';

import { achievementsPrefetchConfig, achievementsPreviewKey } from '@/hooks/achievements/use-achievements';
import { dashboardStatsKey } from '@/hooks/dashboard/use-dashboard';
import { matchesPrefetchConfig, suggestedMatchesKey } from '@/hooks/matches/use-matches';
import { myPartnersKey } from '@/hooks/partners/use-my-partners';
import { profileQueryKey } from '@/hooks/profile/use-profile';
import { requestsQueryKey } from '@/hooks/matches/use-requests';
import { recentSessionsKey, sessionsPrefetchConfig } from '@/hooks/sessions/use-sessions';

import type { PrefetchConfig } from '@/hooks/ui/use-nav-prefetch';

export const routeQueries: Record<string, PrefetchConfig | PrefetchConfig[]> = {
  dashboard: [
    {
      queryKey: dashboardStatsKey,
      queryFn: getDashboardStats,
      staleTime: 2 * 60 * 1000,
    },
    {
      queryKey: suggestedMatchesKey,
      queryFn: () => getMatches(2, 0, undefined, false),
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
  discover: matchesPrefetchConfig,

  requests: {
    queryKey: requestsQueryKey,
    queryFn: getIncomingRequests,
    staleTime: 30 * 1000,
  },

  partner: {
    queryKey: myPartnersKey,
    queryFn: getMyPartners,
    staleTime: 30 * 1000,
  },

  sessions: sessionsPrefetchConfig,

  achievements: achievementsPrefetchConfig,

  profile: {
    queryKey: profileQueryKey,
    queryFn: getProfile,
    staleTime: 30 * 1000,
  },

  // "account" route has no server queries to prefetch
};
