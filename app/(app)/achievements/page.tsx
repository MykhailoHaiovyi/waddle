import type { Metadata } from 'next';

import { AchievementsClient } from '@/components/achievements/achievements-client';

export const metadata: Metadata = { title: 'Achievements' };

// Sync server component — no DB call here. AchievementsClient owns the fetch
// via TanStack Query. Repeat visits within staleTime are served from client
// cache with zero server round-trips. The sidebar prefetches on hover so most
// navigations arrive with data already cached.
export default function AchievementsPage() {
  return <AchievementsClient />;
}
