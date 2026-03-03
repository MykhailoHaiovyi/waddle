import { useQuery } from '@tanstack/react-query';
import { getMatches } from '@/lib/actions/matches';

export const matchesQueryKey = ['matches'] as const;

export function useMatches() {
  return useQuery({
    queryKey: matchesQueryKey,
    queryFn: getMatches,
    staleTime: 5 * 60 * 1000,
  });
}
