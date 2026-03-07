import { useQuery } from '@tanstack/react-query';

import { getMatches } from '@/lib/actions/matches';

export const matchesQueryKey = ['matches'] as const;
export const suggestedMatchesKey = ['matches', 'suggested'] as const;

export function useMatches() {
  return useQuery({
    queryKey: matchesQueryKey,
    queryFn: getMatches,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSuggestedMatches() {
  return useQuery({
    queryKey: suggestedMatchesKey,
    queryFn: async () => {
      const matches = await getMatches();
      return matches.slice(0, 2);
    },
    staleTime: 5 * 60 * 1000,
  });
}
