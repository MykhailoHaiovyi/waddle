import { useQuery } from '@tanstack/react-query';

import { getProfile } from '@/lib/actions/profile';

export const profileQueryKey = ['profile'] as const;

export function useProfile() {
  return useQuery({
    queryKey: profileQueryKey,
    queryFn: getProfile,
  });
}
