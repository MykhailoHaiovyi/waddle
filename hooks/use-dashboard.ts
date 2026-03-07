import { useQuery } from '@tanstack/react-query';

import { getDashboardStats } from '@/lib/actions/dashboard';

export const dashboardStatsKey = ['dashboardStats'] as const;

export function useDashboardStats() {
  return useQuery({
    queryKey: dashboardStatsKey,
    queryFn: getDashboardStats,
    staleTime: 2 * 60 * 1000,
  });
}
