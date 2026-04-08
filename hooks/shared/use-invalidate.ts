'use client';

import { useQueryClient } from '@tanstack/react-query';

import {
  achievementsKey,
  achievementsPreviewKey,
} from '@/hooks/achievements/use-achievements';
import { dashboardStatsKey } from '@/hooks/dashboard/use-dashboard';
import {
  matchesQueryKey,
  suggestedMatchesKey,
} from '@/hooks/matches/use-matches';
import {
  requestCountQueryKey,
  requestsQueryKey,
} from '@/hooks/matches/use-requests';
import { myPartnersKey } from '@/hooks/partners/use-my-partners';
import { linkedAccountsQueryKey } from '@/hooks/profile/use-linked-accounts';
import { profileQueryKey } from '@/hooks/profile/use-profile';
import { activePartnersQueryKey } from '@/hooks/sessions/use-active-partners';
import {
  recentSessionsKey,
  sessionsQueryKey,
} from '@/hooks/sessions/use-sessions';

export function useInvalidate() {
  const queryClient = useQueryClient();

  const inv = (key: readonly string[]) =>
    queryClient.invalidateQueries({ queryKey: key });

  return {
    achievements: () =>
      Promise.all([inv(achievementsKey), inv(achievementsPreviewKey)]),
    dashboard: () =>
      Promise.all([
        inv(dashboardStatsKey),
        inv(recentSessionsKey),
        inv(suggestedMatchesKey),
      ]),
    sessions: () =>
      Promise.all([inv(sessionsQueryKey), inv(recentSessionsKey)]),
    matches: () =>
      Promise.all([inv(matchesQueryKey), inv(suggestedMatchesKey)]),
    requests: () =>
      Promise.all([inv(requestsQueryKey), inv(requestCountQueryKey)]),
    partners: () =>
      Promise.all([inv(myPartnersKey), inv(activePartnersQueryKey)]),
    profile: () => inv(profileQueryKey),
    linkedAccounts: () => inv(linkedAccountsQueryKey),
  };
}
