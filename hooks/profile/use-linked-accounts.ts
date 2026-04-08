import { useQuery } from '@tanstack/react-query';

import { getLinkedAccounts } from '@/lib/actions/account';

export const linkedAccountsQueryKey = ['linked-accounts'] as const;

export function useLinkedAccounts() {
  return useQuery({
    queryKey: linkedAccountsQueryKey,
    queryFn: getLinkedAccounts,
    staleTime: 5 * 60 * 1000,
  });
}
