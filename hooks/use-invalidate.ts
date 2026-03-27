'use client';

import { useQueryClient } from '@tanstack/react-query';

import {
  achievementsKey,
  achievementsPreviewKey,
} from '@/hooks/use-achievements';
import { activePartnersQueryKey } from '@/hooks/use-active-partners';
import { dashboardStatsKey } from '@/hooks/use-dashboard';
import { linkedAccountsQueryKey } from '@/hooks/use-linked-accounts';
import { matchesQueryKey, suggestedMatchesKey } from '@/hooks/use-matches';
import { myPartnersKey } from '@/hooks/use-my-partners';
import { profileQueryKey } from '@/hooks/use-profile';
import { requestCountQueryKey, requestsQueryKey } from '@/hooks/use-requests';
import { recentSessionsKey, sessionsQueryKey } from '@/hooks/use-sessions';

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
