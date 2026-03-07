import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { getSessions } from '@/lib/actions/sessions';

export const sessionsQueryKey = ['sessions'] as const;
export const recentSessionsKey = ['sessions', 'recent'] as const;

const PAGE_SIZE = 20;

export function useSessions() {
  return useInfiniteQuery({
    queryKey: sessionsQueryKey,
    queryFn: ({ pageParam }) => getSessions(PAGE_SIZE, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((n, p) => n + p.sessions.length, 0);
      return loaded < lastPage.totalCount ? loaded : undefined;
    },
    staleTime: 30 * 1000,
  });
}

export function useRecentSessions() {
  return useQuery({
    queryKey: recentSessionsKey,
    queryFn: () => getSessions(3, 0),
    staleTime: 2 * 60 * 1000,
  });
}
