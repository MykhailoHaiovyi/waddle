import { useQuery } from '@tanstack/react-query';

import { getDashboardStats } from '@/lib/actions/dashboard';

export const dashboardStatsKey = ['dashboardStats'] as const;

const STALE_TIME = 2 * 60 * 1000;

export function useDashboardStats() {
  return useQuery({
    queryKey: dashboardStatsKey,
    queryFn: getDashboardStats,
    staleTime: STALE_TIME,
  });
}
