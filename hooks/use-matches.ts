import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';

import { getMatches } from '@/lib/actions/matches';
import type { MatchFilters } from '@/lib/validations/filters';

import type { PrefetchConfig } from './use-nav-prefetch';

export const matchesQueryKey = ['matches'] as const;
export const suggestedMatchesKey = ['matches', 'suggested'] as const;

const PAGE_SIZE = 5;
const STALE_TIME = 5 * 60 * 1000;

const DEFAULT_FILTERS: MatchFilters = {
  experience: 'ALL',
  timezone: 'ALL',
  goal: 'ALL',
};

export const matchesPrefetchConfig: PrefetchConfig = {
  type: 'infiniteQuery',
  queryKey: [...matchesQueryKey, DEFAULT_FILTERS],
  queryFn: ({ pageParam }) =>
    getMatches(PAGE_SIZE, pageParam as number, DEFAULT_FILTERS, false),
  staleTime: STALE_TIME,
  initialPageParam: 0,
};

export function useMatches(filters: MatchFilters = DEFAULT_FILTERS) {
  return useInfiniteQuery({
    queryKey: [...matchesQueryKey, filters],
    queryFn: ({ pageParam }) =>
      getMatches(PAGE_SIZE, pageParam as number, filters, true),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((n, p) => n + p.matches.length, 0);
      return loaded < lastPage.totalCount ? loaded : undefined;
    },
    staleTime: STALE_TIME,
    placeholderData: keepPreviousData,
  });
}

export function useSuggestedMatches() {
  return useQuery({
    queryKey: suggestedMatchesKey,
    queryFn: () => getMatches(2, 0, DEFAULT_FILTERS, false),
    select: (d) => d.matches,
    staleTime: STALE_TIME,
  });
}
