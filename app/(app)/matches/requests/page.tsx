import type { Metadata } from 'next';

import { RequestsPageClient } from '@/components/matches/requests-page-client';

export const metadata: Metadata = { title: 'Requests' };

export default function RequestsPage() {
  return <RequestsPageClient />;
}
