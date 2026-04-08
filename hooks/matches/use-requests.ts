import { useQuery } from '@tanstack/react-query';

import {
  getIncomingRequestCount,
  getIncomingRequests,
} from '@/lib/actions/partner-requests';

export const requestsQueryKey = ['requests'] as const;
export const requestCountQueryKey = ['requests', 'count'] as const;

export function useRequests() {
  return useQuery({
    queryKey: requestsQueryKey,
    queryFn: getIncomingRequests,
    staleTime: 30 * 1000,
  });
}

export function useRequestCount() {
  return useQuery({
    queryKey: requestCountQueryKey,
    queryFn: getIncomingRequestCount,
    staleTime: 30 * 1000,
  });
}
