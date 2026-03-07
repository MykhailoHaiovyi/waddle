import { useQuery } from '@tanstack/react-query';

import { getMyPartners } from '@/lib/actions/partnerships';

export const myPartnersKey = ['myPartners'] as const;

export function useMyPartners() {
  return useQuery({
    queryKey: myPartnersKey,
    queryFn: getMyPartners,
    staleTime: 30 * 1000,
  });
}
