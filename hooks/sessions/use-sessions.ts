import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { activePartnersQueryKey } from '@/hooks/sessions/use-active-partners';
import type { PrefetchConfig } from '@/hooks/ui/use-nav-prefetch';

import {
  getActivePartners,
  getPendingConfirmations,
  getSessions,
} from '@/lib/actions/sessions';

export const sessionsQueryKey = ['sessions'] as const;
export const recentSessionsKey = ['sessions', 'recent'] as const;
export const pendingConfirmationsKey = [
  'sessions',
  'pending-confirmations',
] as const;

const PAGE_SIZE = 20;
const STALE_TIME = 30 * 1000;
const INFINITE_QUERY_STALE_TIME = 2 * 60 * 1000;

type Page = Awaited<ReturnType<typeof getSessions>>;

const getNextPageParam = (lastPage: Page, allPages: Page[]) => {
  const loaded = allPages.reduce((n, p) => n + p.sessions.length, 0);
  return loaded < lastPage.totalCount ? loaded : undefined;
};

export const sessionsPrefetchConfig: PrefetchConfig[] = [
  {
    type: 'infiniteQuery',
    queryKey: sessionsQueryKey,
    queryFn: ({ pageParam }) => getSessions(20, pageParam as number),
    staleTime: STALE_TIME,
    initialPageParam: 0,
    getNextPageParam,
  },
  {
    queryKey: activePartnersQueryKey,
    queryFn: getActivePartners,
    staleTime: INFINITE_QUERY_STALE_TIME,
  },
];

export function useSessions(status?: 'PENDING' | 'CONFIRMED' | 'REJECTED') {
  return useInfiniteQuery({
    queryKey: status ? [...sessionsQueryKey, status] : sessionsQueryKey,
    queryFn: ({ pageParam }) => getSessions(PAGE_SIZE, pageParam, status),
    initialPageParam: 0,
    getNextPageParam,
    staleTime: STALE_TIME,
  });
}

export function useRecentSessions() {
  return useQuery({
    queryKey: recentSessionsKey,
    queryFn: () => getSessions(3, 0),
    staleTime: INFINITE_QUERY_STALE_TIME,
  });
}

export function usePendingConfirmations() {
  return useQuery({
    queryKey: pendingConfirmationsKey,
    queryFn: getPendingConfirmations,
    staleTime: STALE_TIME,
  });
}
