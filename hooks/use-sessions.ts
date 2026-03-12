import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { getActivePartners, getSessions } from '@/lib/actions/sessions';

import { activePartnersQueryKey } from './use-active-partners';
import type { PrefetchConfig } from './use-nav-prefetch';

export const sessionsQueryKey = ['sessions'] as const;
export const recentSessionsKey = ['sessions', 'recent'] as const;

const PAGE_SIZE = 20;
const STALE_TIME = 30 * 1000;
const INFINITE_QUERY_STALE_TIME = 2 * 60 * 1000;

export const sessionsPrefetchConfig: PrefetchConfig[] = [
  {
    type: 'infiniteQuery',
    queryKey: sessionsQueryKey,
    queryFn: ({ pageParam }) => getSessions(20, pageParam as number),
    staleTime: STALE_TIME,
    initialPageParam: 0,
  },
  {
    queryKey: activePartnersQueryKey,
    queryFn: getActivePartners,
    staleTime: INFINITE_QUERY_STALE_TIME,
  },
];

export function useSessions() {
  return useInfiniteQuery({
    queryKey: sessionsQueryKey,
    queryFn: ({ pageParam }) => getSessions(PAGE_SIZE, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((n, p) => n + p.sessions.length, 0);
      return loaded < lastPage.totalCount ? loaded : undefined;
    },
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
