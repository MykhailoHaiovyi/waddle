import type { Metadata } from 'next';

import { DiscoverPageClient } from '@/components/matches/discover-page-client';

export const metadata: Metadata = { title: 'Discover' };

export default function DiscoverPage() {
  return <DiscoverPageClient />;
}
