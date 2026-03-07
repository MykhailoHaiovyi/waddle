import type { Metadata } from 'next';
import { AccountPreferencesClient } from '@/components/profile/account-preferences-client';

export const metadata: Metadata = { title: 'Account Preferences' };

export default function AccountPreferencesPage() {
  return <AccountPreferencesClient />;
}
