import { useQuery } from '@tanstack/react-query';

import { getActivePartners } from '@/lib/actions/sessions';

export const activePartnersQueryKey = ['activePartners'] as const;

export function useActivePartners() {
  return useQuery({
    queryKey: activePartnersQueryKey,
    queryFn: getActivePartners,
    staleTime: 2 * 60 * 1000,
  });
}
