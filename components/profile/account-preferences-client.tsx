'use client';

import { Skeleton } from '@/components/ui/skeleton';

import { useProfile } from '@/hooks/profile/use-profile';

import { ProfilePreferences } from './profile-preferences';

function AccountPreferencesSkeleton() {
  return (
    <div className="max-w-4xl">
      <div className="space-y-5">
        <div className="rounded-lg border border-border bg-surface p-5">
          <Skeleton className="mb-3 h-3 w-16" />
          <div className="space-y-2">
            <Skeleton className="h-9 w-full rounded-md" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AccountPreferencesClient() {
  const { isLoading } = useProfile();

  if (isLoading) return <AccountPreferencesSkeleton />;

  return (
    <div className="max-w-4xl">
      <ProfilePreferences />
    </div>
  );
}
