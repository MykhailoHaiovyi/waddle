import type { Metadata } from 'next';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';

import { DashboardClient } from '@/components/dashboard/dashboard-client';
import { dashboardStatsKey } from '@/hooks/use-dashboard';
import { getDashboardStats } from '@/lib/actions/dashboard';
import { getQueryClient } from '@/lib/get-query-client';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: dashboardStatsKey,
    queryFn: getDashboardStats,
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <DashboardClient />
    </HydrationBoundary>
  );
}
