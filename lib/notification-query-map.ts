import type { QueryKey } from '@tanstack/react-query';

import {
  achievementsKey,
  achievementsPreviewKey,
} from '@/hooks/use-achievements';
import { activePartnersQueryKey } from '@/hooks/use-active-partners';
import { dashboardStatsKey } from '@/hooks/use-dashboard';
import { matchesQueryKey, suggestedMatchesKey } from '@/hooks/use-matches';
import { myPartnersKey } from '@/hooks/use-my-partners';
import { requestCountQueryKey, requestsQueryKey } from '@/hooks/use-requests';
import {
  pendingConfirmationsKey,
  recentSessionsKey,
  sessionsQueryKey,
} from '@/hooks/use-sessions';

import type { NotificationType } from '@/types';

export const NOTIFICATION_QUERY_MAP: Partial<
  Record<NotificationType, readonly QueryKey[]>
> = {
  REQUEST_SENT: [
    requestsQueryKey,
    requestCountQueryKey,
    matchesQueryKey,
    suggestedMatchesKey,
  ],
  REQUEST_ACCEPTED: [
    requestsQueryKey,
    requestCountQueryKey,
    matchesQueryKey,
    myPartnersKey,
    activePartnersQueryKey,
    dashboardStatsKey,
    suggestedMatchesKey,
  ],
  REQUEST_DECLINED: [
    requestsQueryKey,
    requestCountQueryKey,
    matchesQueryKey,
    suggestedMatchesKey,
  ],
  PARTNERSHIP_ENDED: [
    myPartnersKey,
    activePartnersQueryKey,
    dashboardStatsKey,
    suggestedMatchesKey,
  ],
  SESSION_LOGGED: [
    sessionsQueryKey,
    recentSessionsKey,
    pendingConfirmationsKey,
    dashboardStatsKey,
  ],
  SESSION_CONFIRMATION_REQUEST: [pendingConfirmationsKey, recentSessionsKey],
  SESSION_CONFIRMED: [
    sessionsQueryKey,
    recentSessionsKey,
    dashboardStatsKey,
    achievementsKey,
    achievementsPreviewKey,
  ],
  SESSION_REJECTED: [sessionsQueryKey, pendingConfirmationsKey],
  BADGE_EARNED: [achievementsKey, achievementsPreviewKey, dashboardStatsKey],
  // STREAK_NUDGE — reminder only, no data changed → no invalidation
};
