import type { Metadata } from 'next';

import { PartnersClient } from '@/components/partners/partners-client';

export const metadata: Metadata = { title: 'My Partner' };

export default function PartnerPage() {
  return <PartnersClient />;
}
