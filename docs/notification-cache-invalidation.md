# Notification-Driven Cache Invalidation

How Waddle uses incoming notifications to keep TanStack Query caches fresh without over-fetching.

---

## The problem

Server state (matches, sessions, partner requests) changes when other users take actions. The current user's cache goes stale the moment that happens. Options:

| Strategy | Drawback |
|----------|----------|
| Short polling interval on every query | Burns requests; expensive at scale |
| Refetch on window focus | Too slow — user may not switch tabs |
| Manual invalidation after own mutations | Only covers the actor, not other users |
| **Notification-driven invalidation** | **Targeted; triggered by the actual event** |

When a notification arrives via Supabase Realtime, we already know *what changed* from the `type` field. That's enough to invalidate only the affected query keys.

---

## Architecture

```
Server action
  └─ writes Notification row (Prisma)
       └─ Supabase Realtime broadcasts INSERT
            └─ useNotifications hook receives payload
                 └─ queryClient.invalidateQueries(mapped keys)
                      └─ TanStack Query refetches stale data
```

The Realtime subscription lives in `store/notification-store.ts`. The hook (`hooks/use-notifications.ts`) receives each new notification and is the right place to trigger invalidations.

---

## Notification → query key mapping

Query key constants are exported from individual hook files — import them directly so the map stays in sync automatically:

| Constant | Exported from |
|----------|--------------|
| `requestsQueryKey` | `hooks/use-requests.ts` |
| `requestCountQueryKey` | `hooks/use-requests.ts` |
| `matchesQueryKey` | `hooks/use-matches.ts` |
| `suggestedMatchesKey` | `hooks/use-matches.ts` |
| `myPartnersKey` | `hooks/use-my-partners.ts` |
| `activePartnersQueryKey` | `hooks/use-active-partners.ts` |
| `sessionsQueryKey` | `hooks/use-sessions.ts` |
| `recentSessionsKey` | `hooks/use-sessions.ts` |
| `pendingConfirmationsKey` | `hooks/use-sessions.ts` |
| `dashboardStatsKey` | `hooks/use-dashboard.ts` |
| `achievementsKey` | `hooks/use-achievements.ts` |
| `achievementsPreviewKey` | `hooks/use-achievements.ts` |
| `profileQueryKey` | `hooks/use-profile.ts` |
| `notificationsQueryKey` | `hooks/use-notifications.ts` |

```ts
// lib/notification-query-map.ts

import type { NotificationType } from '@/types';
import type { QueryKey } from '@tanstack/react-query';

import { achievementsKey, achievementsPreviewKey } from '@/hooks/use-achievements';
import { activePartnersQueryKey } from '@/hooks/use-active-partners';
import { dashboardStatsKey } from '@/hooks/use-dashboard';
import { matchesQueryKey, suggestedMatchesKey } from '@/hooks/use-matches';
import { myPartnersKey } from '@/hooks/use-my-partners';
import { requestsQueryKey, requestCountQueryKey } from '@/hooks/use-requests';
import { sessionsQueryKey, recentSessionsKey, pendingConfirmationsKey } from '@/hooks/use-sessions';

export const NOTIFICATION_QUERY_MAP: Partial<Record<NotificationType, QueryKey[]>> = {
  REQUEST_SENT:                  [requestsQueryKey, requestCountQueryKey, matchesQueryKey, suggestedMatchesKey],
  REQUEST_ACCEPTED:              [requestsQueryKey, requestCountQueryKey, myPartnersKey, activePartnersQueryKey, dashboardStatsKey],
  REQUEST_DECLINED:              [requestsQueryKey, requestCountQueryKey],
  PARTNERSHIP_ENDED:             [myPartnersKey, activePartnersQueryKey, dashboardStatsKey],
  SESSION_LOGGED:                [sessionsQueryKey, recentSessionsKey, pendingConfirmationsKey, dashboardStatsKey],
  SESSION_CONFIRMATION_REQUEST:  [pendingConfirmationsKey],
  SESSION_CONFIRMED:             [sessionsQueryKey, recentSessionsKey, dashboardStatsKey, achievementsKey, achievementsPreviewKey],
  SESSION_REJECTED:              [sessionsQueryKey, pendingConfirmationsKey],
  BADGE_EARNED:                  [achievementsKey, achievementsPreviewKey, dashboardStatsKey],
  // STREAK_NUDGE — no data changed, UI-only, no invalidation needed
};
```

If a query key constant is ever renamed or moved, TypeScript will break the import here — catching drift at compile time rather than at runtime.

---

## Batched invalidation

Two notifications of the same type can arrive within milliseconds of each other (e.g., auto-match creates two `REQUEST_ACCEPTED` rows simultaneously). Without batching, each triggers a separate `invalidateQueries` call and a separate refetch.

The fix is a 50 ms debounce window that collapses bursts into a single flush. `QueryKey` values are arrays and can't go into a `Set` by reference, so serialize them to JSON first:

```ts
// lib/invalidation-batcher.ts

import type { QueryClient, QueryKey } from '@tanstack/react-query';

const pendingInvalidations = new Set<string>(); // JSON-stringified keys
let flushTimer: ReturnType<typeof setTimeout> | null = null;

export function scheduleInvalidation(keys: readonly QueryKey[], queryClient: QueryClient) {
  for (const key of keys) {
    pendingInvalidations.add(JSON.stringify(key));
  }
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    for (const serialized of pendingInvalidations) {
      queryClient.invalidateQueries({ queryKey: JSON.parse(serialized) });
    }
    pendingInvalidations.clear();
    flushTimer = null;
  }, 50);
}
```

50 ms is tight enough to feel instant, wide enough to catch any burst that a single server action might produce.

---

## Integration in `useNotifications`

Add invalidation inside the `onInsert` callback in `hooks/use-notifications.ts`:

```ts
subscribeRealtime(
  session.user.id,
  session.user.supabaseAccessToken,
  (notification) => {
    // 1. Append to local notification list
    queryClient.setQueryData(
      notificationsQueryKey,
      (old: Notification[] = []) => [notification, ...old],
    );
    setOptimisticAllRead(false);

    // 2. Schedule batched invalidation
    const keys = NOTIFICATION_QUERY_MAP[notification.type] ?? [];
    if (keys.length > 0) {
      scheduleInvalidation(keys, queryClient);
    }
  },
);
```

`invalidateQueries` marks the query as stale. TanStack Query refetches automatically if any component currently has that query mounted; otherwise it refetches on next mount.

---

## Own mutations — don't wait for the notification

When the *current user* performs an action, invalidate at the call site immediately. Do not rely on the notification round-trip (write → DB → Realtime → hook → invalidate) because it adds ~200–500 ms of unnecessary latency.

```ts
// Example: user sends a partner request
async function handleSendRequest(receiverId: string) {
  await sendPartnerRequest(receiverId);
  // Invalidate immediately — the actor sees fresh state right away
  queryClient.invalidateQueries({ queryKey: ['partner-requests'] });
  queryClient.invalidateQueries({ queryKey: ['matches'] });
}
```

The notification will still arrive for the *receiver* and trigger their cache invalidation via the Realtime path.

---

## Stale-time as a safety net

Realtime can miss events (WebSocket reconnect, brief disconnect). Set a `staleTime` on queries so they eventually self-heal even without a notification:

```ts
useQuery({
  queryKey: ['sessions'],
  queryFn: getSessions,
  staleTime: 30 * 1000, // tolerate up to 30 s of staleness
});
```

`useNotifications` already sets `staleTime: 30_000` on the notifications query itself. Apply the same to other critical queries.

---

## What NOT to invalidate

- **`notifications`** — managed directly via `setQueryData` in the `onInsert` callback; invalidating it would cause a redundant network request.
- **`STREAK_NUDGE`** — nudge notifications are reminders, not data-change events. No cache invalidation needed.
- **Static reference data** (skill list, badge catalog) — never changes at runtime; no invalidation needed.

---

## Key maintainability rules

1. **Centralise the map** — `NOTIFICATION_QUERY_MAP` is the single place that connects notification types to query keys. Never scatter `invalidateQueries` calls across multiple components.
2. **Centralise query keys** — define query key arrays as constants (e.g. `sessionsQueryKey`, `partnersQueryKey`) and import them into both the hook and the map. String literals in two places will drift.
3. **New notification type checklist**:
   - Add the type to `NotificationType` in `types/index.ts` and `prisma/schema.prisma`
   - Add a server action call to `createNotification()` in the relevant action file
   - Add an entry to `NOTIFICATION_QUERY_MAP` (or explicitly leave it out with a comment if no data changed)
