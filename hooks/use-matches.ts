import { useQuery } from '@tanstack/react-query';

import { getMatches } from '@/lib/actions/matches';

import type { PrefetchConfig } from './use-nav-prefetch';

export const matchesQueryKey = ['matches'] as const;
export const suggestedMatchesKey = ['matches', 'suggested'] as const;

const STALE_TIME = 5 * 60 * 1000;

export const matchesPrefetchConfig: PrefetchConfig = {
  queryKey: matchesQueryKey,
  queryFn: () => getMatches(),
  staleTime: STALE_TIME,
};

export function useMatches() {
  return useQuery({
    queryKey: matchesQueryKey,
    queryFn: () => getMatches(),
    staleTime: STALE_TIME,
  });
}

export function useSuggestedMatches() {
  return useQuery({
    queryKey: suggestedMatchesKey,
    queryFn: async () => {
      const matches = await getMatches(10);
      return matches.slice(0, 2);
    },
    staleTime: STALE_TIME,
  });
}
