'use client';

import Link from 'next/link';

import { ArrowRight, Settings } from 'lucide-react';

import { Skeleton } from '@/components/ui/skeleton';

import { useProfile } from '@/hooks/profile/use-profile';

import { ProfileForm } from './profile-form';

function FieldSkeleton({ width = 'w-full' }: { width?: string }) {
  return (
    <div className="mb-4">
      <Skeleton className="mb-1.5 h-3 w-24" />
      <Skeleton className={`h-9 ${width}`} />
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="max-w-4xl">
      <div className="grid grid-cols-1 gap-5">
        <div className="space-y-5">
          <div className="rounded-lg border border-border bg-surface p-5">
            <div className="mb-5 flex items-center gap-4">
              <Skeleton className="h-16 w-16 rounded-full" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            </div>

            <FieldSkeleton />

            <div className="mb-4">
              <Skeleton className="mb-1.5 h-3 w-44" />
              <Skeleton className="h-20 w-full" />
            </div>

            <FieldSkeleton />

            <div className="mb-4">
              <Skeleton className="mb-1.5 h-3 w-12" />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Skeleton className="h-11 rounded-lg" />
                <Skeleton className="h-11 rounded-lg" />
                <Skeleton className="h-11 rounded-lg" />
                <Skeleton className="h-11 rounded-lg" />
              </div>
            </div>

            <div className="mb-4">
              <Skeleton className="mb-1.5 h-3 w-20" />
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton
                    key={i}
                    className="h-8 rounded-full"
                    style={{ width: `${60 + (i % 3) * 20}px` }}
                  />
                ))}
              </div>
            </div>

            <FieldSkeleton />
            <FieldSkeleton />

            <div className="flex items-center justify-between border-t border-border pt-4">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-5 w-9 rounded-full" />
            </div>
          </div>

          <Skeleton className="h-9 w-28 rounded-md" />
        </div>
      </div>
    </div>
  );
}

export function ProfilePageClient() {
  const { data: user, isLoading } = useProfile();

  if (isLoading) return <ProfileSkeleton />;
  if (!user) return null;

  return (
    <div className="max-w-4xl">
      <div className="grid grid-cols-1 gap-5">
        <ProfileForm user={user} />

        <Link
          href="/account-preferences"
          className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-dim transition-colors hover:border-border-hv hover:text-foreground lg:hidden"
        >
          <span className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            Account Preferences
          </span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
