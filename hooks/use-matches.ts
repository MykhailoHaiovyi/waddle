import { useQuery } from '@tanstack/react-query';

import { getMatches } from '@/lib/actions/matches';

import type { PrefetchConfig } from './use-nav-prefetch';

export const matchesQueryKey = ['matches'] as const;
export const suggestedMatchesKey = ['matches', 'suggested'] as const;

const STALE_TIME = 5 * 60 * 1000;

export const matchesPrefetchConfig: PrefetchConfig = {
  queryKey: matchesQueryKey,
  queryFn: () => getMatches(100, true),
  staleTime: STALE_TIME,
};

export function useMatches() {
  return useQuery({
    queryKey: matchesQueryKey,
    queryFn: () => getMatches(100, true), // process pending job
    staleTime: STALE_TIME,
  });
}

export function useSuggestedMatches() {
  return useQuery({
    queryKey: suggestedMatchesKey,
    queryFn: () => getMatches(2, false), // never block dashboard on recalculation
    staleTime: STALE_TIME,
  });
}
