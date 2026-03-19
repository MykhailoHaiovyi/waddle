# Dashboard Performance

**Scope:** Dashboard page and notification subscription.
**Goal:** Reduce initial JS bundle (~150 KiB savings), eliminate the loading skeleton on first paint, and improve bfcache compatibility.

---

## Issues & Fixes

### 1. `dashboard-client.tsx` — Eager imports of below-fold components

**Location:** `components/dashboard/dashboard-client.tsx:9–16`
**Severity:** High — all dashboard components ship in the initial bundle even though several are never visible on first paint.

**Problem:**
```ts
import { AchievementsPreview } from './achievements-preview';
import { ActivityFeed } from './activity-timeline';
import { SuggestedMatches } from './suggested-matches';
```
All three are unconditionally bundled:
- `AchievementsPreview` — only rendered on mobile (`lg:hidden`), never on desktop
- `ActivityFeed` — below fold, depends on `useRecentSessions` data
- `SuggestedMatches` — below fold, depends on `useSuggestedMatches` data

**Fix:** Replace with `React.lazy` + `Suspense`:
```ts
import { lazy, Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

const AchievementsPreview = lazy(() =>
  import('./achievements-preview').then((m) => ({ default: m.AchievementsPreview })),
);
const ActivityFeed = lazy(() =>
  import('./activity-timeline').then((m) => ({ default: m.ActivityFeed })),
);
const SuggestedMatches = lazy(() =>
  import('./suggested-matches').then((m) => ({ default: m.SuggestedMatches })),
);
```

Wrap each lazy usage in `<Suspense fallback={<Skeleton ... />}>`. The existing inline loading checks (`recent.isLoading`, `suggested.isLoading`) can remain as-is — the Suspense fallback only fires on the first chunk load.

---

### 2. `app/(app)/dashboard/page.tsx` — No server-side prefetch

**Location:** `app/(app)/dashboard/page.tsx`
**Severity:** High — `DashboardClient` fires `getDashboardStats` client-side after mount, causing a loading skeleton flash on every hard navigation to `/dashboard`.

**Problem:**
```ts
export default function DashboardPage() {
  return <DashboardClient />;
}
```
`DashboardClient` relies entirely on `useDashboardStats()` (TanStack Query) to load data. On first render the cache is empty, so it shows `<DashboardSkeleton />` until the round-trip completes.

**Fix:** Prefetch in the server component and dehydrate into `HydrationBoundary`:
```ts
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { getQueryClient } from '@/lib/get-query-client';
import { getDashboardStats } from '@/lib/actions/dashboard';
import { dashboardStatsKey } from '@/hooks/use-dashboard';

export default async function DashboardPage() {
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: dashboardStatsKey,
    queryFn: getDashboardStats,
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <DashboardClient />
    </HydrationBoundary>
  );
}
```

`DashboardClient` finds the cache already populated on mount — `isLoading` is false immediately and the skeleton is never shown. Subsequent client-side navigations still benefit from `staleTime`.

> Requires `lib/get-query-client.ts` — a server-side singleton that creates one `QueryClient` per request. See `docs/prefetching.md` for the pattern already in use in this project.

---

### 3. `lib/actions/dashboard.ts` — `totalSessions` counts all users

**Location:** `lib/actions/dashboard.ts:53`
**Severity:** Medium — data bug, not a performance issue.

**Problem:**
```ts
db.pairSession.count({ where: { status: 'CONFIRMED' } })
```
This counts confirmed sessions across **all users**, not the current user's sessions.

**Fix:** Filter through the partnership — if the user is a member of the partnership, they're involved in the session regardless of who logged it:
```ts
db.pairSession.count({
  where: {
    status: 'CONFIRMED',
    partnership: { OR: [{ user1Id: me }, { user2Id: me }] },
  },
})
```
This counts all confirmed sessions from partnerships the user belongs to (including sessions logged by their partner). Scoping to `loggedById: me` alone would undercount by missing sessions the partner logged.

---

### 4. `use-notifications-subscription.ts` — WebSocket not closed on bfcache freeze

**Location:** `hooks/use-notifications-subscription.ts:32–62`
**Severity:** Medium — prevents back/forward cache (bfcache) on Chromium browsers; every navigation back to `/dashboard` triggers a full reload instead of a cache restore.

**Problem:**
The Supabase Realtime channel (`notification-store.ts:37`) holds an open WebSocket. Browsers freeze (not unload) pages for bfcache, so the `useEffect` cleanup on line 55 (`return () => unsubscribeRealtime()`) **never fires** on back/forward navigation. The browser detects the open WebSocket and marks the page as ineligible for bfcache.

**Fix:** Add `pagehide`/`pageshow` event listeners alongside the `useEffect`:
```ts
useEffect(() => {
  if (!session?.user?.id) {
    unsubscribeRealtime();
    return;
  }

  // ... existing subscribeRealtime(...) call ...

  function handlePageHide() {
    unsubscribeRealtime();
  }

  function handlePageShow() {
    if (!session?.user?.id) return;
    subscribeRealtime(session.user.id, session.user.supabaseAccessToken, onNotification);
  }

  window.addEventListener('pagehide', handlePageHide);
  window.addEventListener('pageshow', handlePageShow);

  return () => {
    unsubscribeRealtime();
    window.removeEventListener('pagehide', handlePageHide);
    window.removeEventListener('pageshow', handlePageShow);
  };
}, [session?.user?.id, /* ... */]);
```

`pagehide` fires before the page is frozen for bfcache and before an actual unload — closing the WebSocket at that point makes the page eligible. `pageshow` fires when the page is restored from bfcache, reopening the connection.

> Note: The `cache-control: no-store` failures in the same Lighthouse report are caused by Next.js automatically setting this header on authenticated pages (any page that reads cookies via `auth()`). This is not actionable without removing auth from the layout.

---

## Implementation Order

| Priority | File | Change |
|---|---|---|
| 1 | `app/(app)/dashboard/page.tsx` | Server prefetch `getDashboardStats` + `HydrationBoundary` |
| 2 | `components/dashboard/dashboard-client.tsx` | `React.lazy` for `SuggestedMatches`, `ActivityFeed`, `AchievementsPreview` |
| 3 | `lib/actions/dashboard.ts` | Fix `totalSessions` filter to scope to current user |
| 4 | `hooks/use-notifications-subscription.ts` | Add `pagehide`/`pageshow` handlers for bfcache |

Items 1 and 2 address the 150 KiB JS savings and loading skeleton. Item 3 is a correctness fix. Item 4 is a bfcache improvement with no visible UX effect but reduces full-page reloads on back navigation.
