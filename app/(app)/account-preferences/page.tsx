import { Suspense } from 'react';

import type { Metadata } from 'next';

import { Skeleton } from '@/components/ui/skeleton';
import { AccountPreferencesClient } from '@/components/profile/account-preferences-client';
import { LoginMethodsSection } from '@/components/profile/login-methods-section';

export const metadata: Metadata = { title: 'Account Preferences' };

function LoginMethodsSkeleton() {
  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <Skeleton className="mb-4 h-4 w-28" />
      <div className="flex flex-col gap-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-4 rounded" />
              <Skeleton className="h-4 w-32" />
            </div>
            <Skeleton className="h-7 w-14 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AccountPreferencesPage() {
  return (
    <div className="max-w-4xl space-y-5">
      <Suspense fallback={<LoginMethodsSkeleton />}>
        <LoginMethodsSection />
      </Suspense>
      <AccountPreferencesClient />
    </div>
  );
}
