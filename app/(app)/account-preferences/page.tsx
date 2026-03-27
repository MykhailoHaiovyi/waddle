import type { Metadata } from 'next';

import { AccountPreferencesClient } from '@/components/profile/account-preferences-client';
import { LoginMethodsSection } from '@/components/profile/login-methods-section';

export const metadata: Metadata = { title: 'Account Preferences' };

export default async function AccountPreferencesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="max-w-4xl space-y-5">
      <LoginMethodsSection error={error} />
      <AccountPreferencesClient />
    </div>
  );
}
