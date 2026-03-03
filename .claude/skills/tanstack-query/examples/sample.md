# TanStack Query — Examples

## Server action (query)

```ts
// lib/actions/profile.ts
'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

export async function getProfile() {
  const session = await auth();
  if (!session?.user?.id) return null;

  return db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, image: true, bio: true },
  });
}
```

## Hook

```ts
// hooks/use-profile.ts
import { useQuery } from '@tanstack/react-query';
import { getProfile } from '@/lib/actions/profile';

export const profileQueryKey = ['profile'] as const;

export function useProfile() {
  return useQuery({
    queryKey: profileQueryKey,
    queryFn: getProfile,
    staleTime: 2 * 60 * 1000,
  });
}
```

## Page (thin wrapper)

```tsx
// app/(app)/profile/page.tsx
import { ProfilePageClient } from '@/components/profile/profile-page-client';

export default function ProfilePage() {
  return <ProfilePageClient />;
}
```

## Client component with loading state

```tsx
// components/profile/profile-page-client.tsx
'use client';

import { Skeleton } from '@/components/ui/skeleton';
import { useProfile } from '@/hooks/use-profile';
import { ProfileForm } from './profile-form';

function ProfileSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-16 w-16 rounded-full" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}

export function ProfilePageClient() {
  const { data: user, isLoading } = useProfile();

  if (isLoading) return <ProfileSkeleton />;
  if (!user) return null;

  return <ProfileForm user={user} />;
}
```

## Cache invalidation after mutation

```tsx
// components/profile/profile-form.tsx
'use client';

import { useQueryClient } from '@tanstack/react-query';
import { profileQueryKey } from '@/hooks/use-profile';
import { updateProfile } from '@/lib/actions/profile';

export function ProfileForm({ user }: { user: ProfileUser }) {
  const queryClient = useQueryClient();

  const onSubmit = async (data: ProfileData) => {
    const result = await updateProfile(data);

    if (!('error' in result)) {
      queryClient.invalidateQueries({ queryKey: profileQueryKey });
    }
  };

  // ...
}
```

## Cross-domain invalidation

```tsx
// After accepting a partner request, invalidate multiple caches
import { matchesQueryKey } from '@/hooks/use-matches';
import { requestsQueryKey, requestCountQueryKey } from '@/hooks/use-requests';

await respondToRequest(requestId, 'ACCEPTED');
queryClient.invalidateQueries({ queryKey: requestsQueryKey });
queryClient.invalidateQueries({ queryKey: requestCountQueryKey });
queryClient.invalidateQueries({ queryKey: matchesQueryKey });
```

## Reading cached data from another component

```tsx
// components/layout/sidebar.tsx — reads profile cache for live name/image
'use client';

import { useProfile } from '@/hooks/use-profile';

export function Sidebar({ user: sessionUser }: SidebarProps) {
  const { data: profile } = useProfile();

  const user = {
    name: profile?.name ?? sessionUser.name,
    image: profile?.image ?? sessionUser.image,
    email: sessionUser.email,
  };

  // render with `user` — updates instantly after profile save
}
```
