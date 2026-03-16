# Notifications System — Waddle

Planning document for the end-to-end notifications system. No code has been written yet.

---

## 1. Overview

Notifications in Waddle follow a simple pipeline:

1. A **server action** completes its main operation (accept request, log session, etc.)
2. It calls `createNotification()`, which inserts a row into the `Notification` table via **Prisma**
3. **Supabase Realtime** automatically broadcasts the INSERT event to all subscribed clients
4. The client-side **`useNotifications` hook** receives the event and appends the new notification to local state
5. The **bell icon** in the topbar shows an unread count; clicking it opens the `NotificationPanel` dropdown

Two clients, one database:
- **Prisma** handles all writes and reads (server actions, API routes)
- **Supabase JS client** (`@supabase/supabase-js`) is used only for the Realtime subscription listener on the client
- They point to the same Supabase PostgreSQL database and work together without conflict

---

## 2. Notification types

### Enum definition (to be added to `prisma/schema.prisma`)

```prisma
enum NotificationType {
  REQUEST_SENT
  REQUEST_ACCEPTED
  REQUEST_DECLINED
  PARTNERSHIP_ENDED
  SESSION_LOGGED
  BADGE_EARNED
  STREAK_NUDGE        // v2 only — requires a scheduler
}
```

### Type table

| Type | Trigger location | Recipient | Message |
|------|-----------------|-----------|---------|
| `REQUEST_SENT` | `createPartnerRequest()` — normal request path | receiver | `"{name} wants to pair with you"` |
| `REQUEST_ACCEPTED` | `createPartnerRequest()` — auto-match path | both users | `"You were matched with {name}!"` |
| `REQUEST_ACCEPTED` | `acceptRequest()` in partnerships.ts | sender | `"{name} accepted your partner request"` |
| `REQUEST_DECLINED` | `declineRequest()` in partnerships.ts | sender | `"{name} declined your partner request"` |
| `PARTNERSHIP_ENDED` | `endPartnership()` in partnerships.ts | other user | `"{name} ended your partnership"` |
| `SESSION_LOGGED` | `logSession()` in sessions.ts | other user in the partnership | `"{name} logged a {type} session with you"` |
| `BADGE_EARNED` | `awardBadgesForUser()` in achievements.ts | earner | `"You earned the \"{badge}\" {emoji} badge!"` |
| `STREAK_NUDGE` | v2 — scheduled job | user | `"Don't break your streak! Log a session today"` |

### Per-type details

#### `REQUEST_SENT`
- **File**: `lib/actions/partner-request.ts`
- **TODO line 94**: `// TODO: notify the receiver that they have a new partner request`
- **Existing comment**: `db.notification.create({ data: { userId: receiverId, type: 'REQUEST_RECEIVED', message: '...' } })`
  - Note: the placeholder uses `REQUEST_RECEIVED` — rename to `REQUEST_SENT` in the enum
- **`relatedId`**: the `PartnerRequest.id` just upserted

#### `REQUEST_ACCEPTED` (auto-match)
- **File**: `lib/actions/partner-request.ts`
- **TODO line 77**: `// TODO: create notifications for both users (auto-match counts as accepted)`
- **Existing comment**:
  ```ts
  // db.notification.createMany({ data: [
  //   { userId: senderId, type: 'REQUEST_ACCEPTED', message: 'Your partner request was automatically matched!' },
  //   { userId: receiverId, type: 'REQUEST_ACCEPTED', message: 'You were automatically matched with a new partner!' },
  // ]});
  ```
- **`relatedId`**: the new `Partnership.id` created in the same block

#### `REQUEST_ACCEPTED` (manual accept)
- **File**: `lib/actions/partnerships.ts`
- **TODO line 224**: `// TODO: create notifications for both users`
- **Existing comment**:
  ```ts
  // db.notification.createMany({ data: [
  //   { userId: request.senderId, type: 'REQUEST_ACCEPTED', message: 'Your partner request was accepted!' },
  //   { userId: request.receiverId, type: 'REQUEST_ACCEPTED', message: 'You accepted a new partner request.' },
  // ]});
  ```
  - Note: only notify the **sender** — the receiver (who clicked Accept) doesn't need a notification
- **`relatedId`**: `requestId`

#### `PARTNERSHIP_ENDED`
- **File**: `lib/actions/partnerships.ts`
- **TODO line 120**: `// TODO: notify the other party that the partnership was ended`
- **Existing comment**:
  ```ts
  // const otherUserId = partnership.user1Id === userId ? partnership.user2Id : partnership.user1Id;
  // db.notification.create({ data: { userId: otherUserId, type: 'PARTNERSHIP_ENDED', message: '...' } });
  // Note: 'PARTNERSHIP_ENDED' must be added to NotificationType in types/index.ts and prisma/schema.prisma
  ```
- **`relatedId`**: `partnershipId`

#### `BADGE_EARNED`
- **File**: `lib/actions/achievements.ts` — `awardBadgesForUser()` (lines 52–58) and lazy-check block in `getAchievementsPageData()` (lines 161–168)
- **No explicit TODO** — the code already creates notifications with `type: 'BADGE'` (string). After the schema migration this must be updated to `type: NotificationType.BADGE_EARNED`.
- **`relatedId`**: `badge.id` (currently not stored — add it)

#### `SESSION_LOGGED` — **Gap: no TODO exists**
- **File**: `lib/actions/sessions.ts` — `logSession()` (line ~203)
- No TODO comment exists but a notification should be sent to the other user in the partnership after a session is created
- The `partner` variable is already computed at line 205: `const partner = partnership.user1Id === userId ? partnership.user2 : partnership.user1`
- **`relatedId`**: `partnership.id`

#### `REQUEST_DECLINED` — **Gap: no TODO exists**
- **File**: `lib/actions/partnerships.ts` — `declineRequest()` (line 263)
- No TODO comment exists. The sender should be notified when their request is declined.
- **`relatedId`**: `requestId`

#### `respondToRequest()` — **Gap: no TODO exists**
- **File**: `lib/actions/partner-request.ts` — `respondToRequest()` (line 201)
- This function handles both ACCEPTED and DECLINED actions but has no TODO for notifications. It overlaps with `acceptRequest`/`declineRequest` in `partnerships.ts`. Determine which is the canonical accept/decline path and add notification calls to whichever is used by the UI.

---

## 3. Database

### Current `Notification` model (before migration)

```prisma
model Notification {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  type      String   // "NEW_MATCH" | "REQUEST_ACCEPTED" | "STREAK" | "BADGE"
  message   String
  read      Boolean  @default(false)
  createdAt DateTime @default(now())
}
```

### Target `Notification` model (after migration)

```prisma
enum NotificationType {
  REQUEST_SENT
  REQUEST_ACCEPTED
  REQUEST_DECLINED
  PARTNERSHIP_ENDED
  SESSION_LOGGED
  BADGE_EARNED
  STREAK_NUDGE
}

model Notification {
  id        String           @id @default(cuid())
  userId    String
  user      User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  type      NotificationType
  message   String
  read      Boolean          @default(false)
  relatedId String?          // partnershipId, requestId, or badgeId depending on type
  createdAt DateTime         @default(now())
}
```

### Field descriptions

| Field | Type | Notes |
|-------|------|-------|
| `id` | `String` | cuid, primary key |
| `userId` | `String` | The user who receives this notification |
| `type` | `NotificationType` | Enum — drives icon and routing in the UI |
| `message` | `String` | Human-readable text, pre-formatted by the server action |
| `read` | `Boolean` | `false` on create; set to `true` by `markAsRead` / `markAllAsRead` actions |
| `relatedId` | `String?` | Optional FK to related entity (request, partnership, badge). Used for deep-linking from the notification. |
| `createdAt` | `DateTime` | Set by the database; used for ordering |

---

## 4. Implementation plan

### Step 1 — Schema migration

1. Add the `NotificationType` enum to `prisma/schema.prisma`
2. Update the `Notification` model: change `type String` → `type NotificationType`, add `relatedId String?`
3. Run the migration:
   ```bash
   pnpm db:migrate
   # when prompted for a name: update-notification-type-enum
   ```
4. Regenerate the Prisma client:
   ```bash
   pnpm db:generate
   ```
5. Update `awardBadgesForUser()` (and the lazy-check block in `getAchievementsPageData()`) to use `type: 'BADGE_EARNED'` instead of `type: 'BADGE'`. These are the only places that already write notifications — everything else has TODOs not yet filled.

---

### Step 2 — Supabase client setup

Install packages:
```bash
pnpm add @supabase/supabase-js @supabase/ssr
```

Create `lib/supabase/server.ts` (server-side client — used for server actions and API routes):
```ts
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export function createSupabaseServerClient() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } },
  );
}
```

Create `lib/supabase/client.ts` (browser-side client — used only for Realtime):
```ts
import { createBrowserClient } from '@supabase/ssr';

export function createSupabaseBrowserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
```

Add to `.env.example`:
```bash
NEXT_PUBLIC_SUPABASE_URL="https://<project>.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="<anon-key>"
```

> The `NEXT_PUBLIC_` prefix is required — these values are intentionally safe to expose to the browser (Supabase anon key is scoped by Row Level Security).

---

### Step 3 — `createNotification` helper

Create `lib/notifications.ts`:

```ts
import type { NotificationType } from '@prisma/client';
import { db } from '@/lib/db';

export async function createNotification(
  userId: string,
  type: NotificationType,
  message: string,
  relatedId?: string,
): Promise<void> {
  await db.notification.create({
    data: { userId, type, message, relatedId },
  });
  // Supabase Realtime picks up the INSERT automatically — no extra work needed here.
}
```

This helper is called inside server actions after the main operation completes. It uses Prisma for the write; Supabase Realtime broadcasts the change to any subscribed clients.

---

### Step 4 — Fill all TODOs

Replace each TODO block with a `createNotification()` call. The user's display name must be fetched before calling (or passed in from data already loaded in the action).

#### `lib/actions/partner-request.ts` — line 94 (`REQUEST_SENT`)

```ts
// After upsert, fetch sender name then:
await createNotification(
  receiverId,
  'REQUEST_SENT',
  `${senderName} wants to pair with you`,
  newRequest.id, // relatedId = requestId
);
```

#### `lib/actions/partner-request.ts` — line 77 (`REQUEST_ACCEPTED`, auto-match)

```ts
// Notify both users — the match was mutual
await Promise.all([
  createNotification(senderId, 'REQUEST_ACCEPTED', `You were automatically matched with ${receiverName}!`, partnership.id),
  createNotification(receiverId, 'REQUEST_ACCEPTED', `You were automatically matched with ${senderName}!`, partnership.id),
]);
```

#### `lib/actions/partnerships.ts` — line 224 (`REQUEST_ACCEPTED`, manual)

```ts
// Notify only the sender — they don't know their request was accepted yet
await createNotification(
  request.senderId,
  'REQUEST_ACCEPTED',
  `${receiverName} accepted your partner request`,
  requestId,
);
```

#### `lib/actions/partnerships.ts` — `declineRequest()` (gap — no TODO yet)

```ts
// After updating request status to DECLINED, notify sender
await createNotification(
  request.senderId,
  'REQUEST_DECLINED',
  `${receiverName} declined your partner request`,
  requestId,
);
```

#### `lib/actions/partnerships.ts` — line 120 (`PARTNERSHIP_ENDED`)

```ts
const otherUserId = partnership.user1Id === userId ? partnership.user2Id : partnership.user1Id;
await createNotification(
  otherUserId,
  'PARTNERSHIP_ENDED',
  `${actorName} ended your partnership`,
  partnershipId,
);
```

#### `lib/actions/sessions.ts` — `logSession()` (gap — no TODO yet)

```ts
// After transaction completes, notify the partner
// `partner` is already available: partnership.user1Id === userId ? partnership.user2 : partnership.user1
await createNotification(
  partner.id,
  'SESSION_LOGGED',
  `${actorName} logged a ${type.toLowerCase().replace('_', ' ')} session with you`,
  partnershipId,
);
```

Place this after the `db.$transaction` block, before the badge award fire-and-forget.

#### `lib/actions/achievements.ts` — update existing `type: 'BADGE'` writes

In `awardBadgesForUser()` (line 54) and the lazy-check block in `getAchievementsPageData()` (line 168):

```ts
// Change:
type: 'BADGE',
// To:
type: 'BADGE_EARNED',
// And add relatedId:
relatedId: b.id,
```

---

### Step 5 — Realtime hook

Create `hooks/use-notifications.ts`:

```ts
'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Notification } from '@/types';

export function useNotifications() {
  const { data: session } = useSession();
  const [notifications, setNotifications] = useState<Notification[]>([]);

  // Fetch initial unread notifications on mount
  useEffect(() => {
    if (!session?.user?.id) return;
    fetch('/api/notifications')
      .then((r) => r.json())
      .then((data) => setNotifications(data));
  }, [session?.user?.id]);

  // Subscribe to Realtime INSERT events
  useEffect(() => {
    if (!session?.user?.id) return;

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel('notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'Notification',
          filter: `userId=eq.${session.user.id}`,
        },
        (payload) => {
          setNotifications((prev) => [payload.new as Notification, ...prev]);
        },
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [session?.user?.id]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return { notifications, unreadCount };
}
```

The hook is the single source of truth. Do not refetch on every bell click.

---

### Step 6 — UI wiring

#### `components/layout/topbar.tsx`

- Import `useNotifications` hook
- Pass `unreadCount` to the bell button
- Wire `onClick` to toggle notification panel open/close state (use Zustand — see Step 7)
- Use `Bell` from `lucide-react` for the bell icon — no emoji
- Show the coral dot only when `unreadCount > 0`:

```tsx
import { Bell } from 'lucide-react';

const { unreadCount } = useNotifications();
// ...
<button onClick={togglePanel} aria-label="Notifications">
  <Bell className="w-4 h-4 text-[#e4e4e8]" />
  {unreadCount > 0 && (
    <span className="absolute top-1.25 right-1.25 w-1.75 h-1.75 rounded-full bg-coral border-2 border-[#0c0c0c]" />
  )}
</button>
```

#### `components/layout/notification-panel.tsx`

Currently an empty stub (1 line). Build it to match the `#notifPanel` section in `waddle-prototype.html` (design reference — see lines 1222–1253 of that file):

- Slide-in panel positioned below the bell (fixed, right-aligned), matches the `.notif-panel` styles in the prototype
- Header row: "Notifications" title + "Mark all read" button — matches `.notif-header` in prototype
- List of `NotificationItem` rows, each showing:
  - Icon derived from `type` — use Lucide icons (e.g. `UserPlus` for requests, `Trophy` for badges, `Zap` for sessions, `UserMinus` for ended partnerships) — no emoji icons in buttons or interactive elements
  - `message` text
  - Relative timestamp (`createdAt`)
  - Unread items have a highlighted background (`.notif-item.unread` in prototype uses accent tint)
- Mark as read on hover using IntersectionObserver: call `markAsRead(id)` server action when a notification row enters the viewport
- "Mark all as read" button calls `markAllAsRead()` server action, then `revalidatePath('/dashboard')`
- Close panel when user clicks outside (matches `document.addEventListener('click', ...)` logic in prototype)

Both `markAsRead` and `markAllAsRead` set `read = true` and call `revalidatePath`.

Lucide icon mapping by `NotificationType`:

| Type | Lucide icon |
|------|-------------|
| `REQUEST_SENT` | `UserPlus` |
| `REQUEST_ACCEPTED` | `Handshake` |
| `REQUEST_DECLINED` | `UserX` |
| `PARTNERSHIP_ENDED` | `UserMinus` |
| `SESSION_LOGGED` | `Zap` |
| `BADGE_EARNED` | `Trophy` |
| `STREAK_NUDGE` | `Flame` |

---

### Step 7 — Zustand store

Use Zustand for UI-only state that doesn't need to survive page reloads:

```ts
// store/notification-store.ts
import { create } from 'zustand';

interface NotificationStore {
  isPanelOpen: boolean;
  togglePanel: () => void;
  closePanel: () => void;
  // Optimistic read state so the dot disappears instantly on "mark all read"
  optimisticAllRead: boolean;
  setOptimisticAllRead: (v: boolean) => void;
}
```

The Realtime hook (`useNotifications`) remains the single source of truth for notification data. Zustand only holds panel open/close and optimistic read state.

---

## 5. Environment variables

```bash
# .env.example additions
NEXT_PUBLIC_SUPABASE_URL="https://<project-ref>.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="<anon-key>"
```

Both values are available in the Supabase dashboard under **Settings → API**.

The `NEXT_PUBLIC_` prefix is required for Next.js to include these in the client bundle. Supabase anon keys are safe to expose to the browser — access is controlled by Row Level Security policies in the database.

---

## 6. Files to create or modify

| File | Action | Notes |
|------|--------|-------|
| `prisma/schema.prisma` | Modify | Add `NotificationType` enum; update `Notification` model |
| `lib/notifications.ts` | Create | `createNotification(userId, type, message, relatedId?)` helper |
| `lib/supabase/server.ts` | Create | Server-side Supabase client (SSR cookies) |
| `lib/supabase/client.ts` | Create | Browser-side Supabase client (Realtime only) |
| `lib/actions/partner-request.ts` | Modify | Fill TODOs at lines 77 and 94 |
| `lib/actions/partnerships.ts` | Modify | Fill TODOs at lines 120 and 224; add missing decline notification |
| `lib/actions/sessions.ts` | Modify | Add SESSION_LOGGED notification after transaction (no TODO exists — gap) |
| `lib/actions/achievements.ts` | Modify | Update `type: 'BADGE'` → `type: 'BADGE_EARNED'`, add `relatedId` in both write sites |
| `hooks/use-notifications.ts` | Create | Realtime hook + initial fetch |
| `components/layout/topbar.tsx` | Modify | Wire bell to unread count + panel toggle |
| `components/layout/notification-panel.tsx` | Create (replace stub) | Full notification dropdown UI |
| `app/api/notifications/route.ts` | Modify or create | GET unread notifications for current user |
| `.env.example` | Modify | Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` |

---

## 7. Gaps flagged

The following notification triggers have **no TODO comment** in the codebase and will be missed during implementation unless explicitly targeted:

1. **`lib/actions/sessions.ts` — `logSession()`**
   No notification is sent to the partner when a session is logged. The partner variable is already available in the function (line 205). A `SESSION_LOGGED` notification should be added after the `db.$transaction` block.

2. **`lib/actions/partnerships.ts` — `declineRequest()`**
   No notification is sent to the sender when their request is declined. A `REQUEST_DECLINED` notification should be added after the `db.partnerRequest.update` call.

3. **`lib/actions/partner-request.ts` — `respondToRequest()`**
   This function handles both `ACCEPTED` and `DECLINED` responses but has no notification logic and no TODO. Determine whether the UI uses `respondToRequest()` or `acceptRequest()`/`declineRequest()` from partnerships.ts as the canonical accept/decline path — only one path should send the notification to avoid duplicates.

4. **`lib/actions/achievements.ts` — two write sites**
   `awardBadgesForUser()` and the lazy-check block inside `getAchievementsPageData()` both write notification rows directly (not through the helper). After the enum migration both must be updated to use `type: 'BADGE_EARNED'` and include `relatedId: b.id`. This is not covered by any TODO.

5. **`lib/partnerships.ts` — `PARTNERSHIP_EXPIRING`**
   Line 1 of this file contains a TODO for expiry notifications but it is scoped to v2 and requires a scheduler (Inngest, Trigger.dev). Flagged here so it is not lost.

---

## 8. What NOT to build in v1

| Feature | Reason deferred |
|---------|----------------|
| `STREAK_NUDGE` | Requires a cron/scheduler (Inngest, Trigger.dev) — no scheduler exists yet |
| Email notifications | Additional infrastructure (Resend, Postmark, etc.) |
| Push notifications | Requires service workers and a push provider |
| `PARTNERSHIP_EXPIRING` | Same scheduler requirement as STREAK_NUDGE; flagged in `lib/partnerships.ts:1` |
