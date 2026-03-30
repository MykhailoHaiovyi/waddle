# Push Notifications — Technical Design

## Overview

Push notifications allow PairWaddle to send OS-level desktop notifications even when the browser tab is closed. This is the primary notification delivery mechanism — chosen over in-tab notifications to reduce feedback loop delay (e.g. partner accepts a request while the user is away from the app).

```
DB event fires (e.g. partner request created)
        ↓
Server action fetches recipient's PushSubscription from DB
        ↓
Server signs + sends push via web-push → browser's push service (FCM / Mozilla)
        ↓
Browser wakes up Service Worker (tab closed, window minimized — doesn't matter)
        ↓
Service Worker calls self.registration.showNotification()
        ↓
OS desktop popup appears
        ↓
User clicks → browser opens/focuses PairWaddle, navigates to relevant page
```

---

## How VAPID keys work

VAPID (Voluntary Application Server Identification) is the authentication layer for Web Push.

- **Private key** — stays server-side only (`VAPID_PRIVATE_KEY`). Used by `web-push` to sign push requests. Never exposed to the browser.
- **Public key** — safe to expose (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`). Passed to the browser during subscription setup. The browser's push service uses it to verify that pushes come from your server.

Generate once:
```bash
npx web-push generate-vapid-keys
```

Add to `.env`:
```bash
NEXT_PUBLIC_VAPID_PUBLIC_KEY="<generated-public-key>"
VAPID_PRIVATE_KEY="<generated-private-key>"
VAPID_EMAIL="mailto:you@example.com"
```

---

## Architecture

### Three moving parts

| Part | Where it runs | Responsibility |
|------|--------------|----------------|
| Service Worker (`public/sw.js`) | Browser (background) | Receives push events, shows notifications, handles clicks |
| Client subscription code | Browser (React component) | Requests permission, creates `PushSubscription`, sends it to server |
| Server push code | Next.js server action / API route | Fetches subscription from DB, signs and sends push via `web-push` |

### Why the Service Worker doesn't need env vars

The Service Worker never sees `VAPID_PRIVATE_KEY` — it only receives the push event from the browser's push service. The public key is used once during `pushManager.subscribe()` in regular client code (which has access to `NEXT_PUBLIC_*` vars). After that, the SW just shows the notification.

---

## Permissions

`Notification.requestPermission()` is the only browser permission needed — it covers both showing popups and registering push subscriptions. One prompt unlocks everything.

Safari on macOS additionally requires "Allow websites to send push notifications" in System Preferences, but this is a user OS setting — nothing to prompt for in code.

---

## Files to create or modify

| File | Action | Notes |
|------|--------|-------|
| `public/sw.js` | Create | Service Worker — handles `push` and `notificationclick` events |
| `lib/web-push.ts` | Create | Server-side `web-push` client + `sendPushNotification()` helper |
| `lib/notification-nav-map.ts` | Create | `NotificationType → path` map |
| `hooks/use-push-subscription.ts` | Create | Registers SW, creates subscription, syncs to server |
| `components/shared/logout-button.tsx` | Modify | Unsubscribe push before `signOut()` |
| `components/profile/delete-account-dialog.tsx` | Modify | Unsubscribe push + clear `localStorage` in `handleDelete` before server action |
| `app/(app)/layout.tsx` | Modify | Mount `usePushSubscription` hook |
| `app/api/push-subscription/route.ts` | Create | `POST` — save subscription; `DELETE` — remove subscription |
| `lib/notifications.ts` | Modify | Call `sendPushNotification()` alongside `createNotification()` |
| `prisma/schema.prisma` | Modify | Add `PushSubscription` model |
| `.env.example` | Modify | Add VAPID env var entries |

---

## Implementation

### 1. Schema

```prisma
model PushSubscription {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  endpoint  String   @unique
  p256dh    String
  auth      String
  createdAt DateTime @default(now())

  @@index([userId])
}
```

One user can have multiple subscriptions (different browsers/devices). `endpoint` is unique per browser install.

Run `pnpm db:migrate` + `pnpm db:generate`.

---

### 2. Service Worker (`public/sw.js`)

```js
// public/sw.js
// No access to process.env — only receives push payloads from the server

self.addEventListener('push', (event) => {
  if (!event.data) return;
  const { title, body, icon, tag, url } = event.data.json();

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: icon ?? '/duck-logo.png',
      tag,
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url ?? '/dashboard';

  event.waitUntil(
    clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Focus existing tab if open
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            client.focus();
            client.navigate(url);
            return;
          }
        }
        // Otherwise open a new tab
        clients.openWindow(url);
      }),
  );
});
```

The server sends a JSON payload — the SW just displays it. No env vars, no VAPID keys.

---

### 3. Server-side push helper (`lib/web-push.ts`)

```ts
import webpush from 'web-push';

webpush.setVapidDetails(
  process.env.VAPID_EMAIL!,
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!,
);

interface PushPayload {
  title: string;
  body: string;
  tag: string;
  url: string;
  icon?: string;
}

export async function sendPushNotification(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
): Promise<void> {
  await webpush.sendNotification(
    {
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.auth },
    },
    JSON.stringify(payload),
  );
}
```

Install: `pnpm add web-push` + `pnpm add -D @types/web-push`.

---

### 4. Subscription API route (`app/api/push-subscription/route.ts`)

Both handlers require an authenticated session — unauthenticated requests are rejected with 401 before any DB access. The `DELETE` handler additionally scopes the deletion to `userId` so a user cannot delete another user's subscription even if they know the endpoint URL.

```ts
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json(null, { status: 401 });

  const { endpoint, keys } = await req.json();

  await db.pushSubscription.upsert({
    where: { endpoint },
    create: {
      userId: session.user.id,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
    },
    update: { userId: session.user.id },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json(null, { status: 401 });

  const { endpoint } = await req.json();
  // Scope deletion to current user — prevents deleting another user's subscription
  await db.pushSubscription.deleteMany({
    where: { endpoint, userId: session.user.id },
  });

  return NextResponse.json({ ok: true });
}
```

---

### 5. Client subscription hook (`hooks/use-push-subscription.ts`)

The registration logic lives in a private helper `registerPushSubscription()` defined in the same file. **Do not export or use it anywhere else** — it is an implementation detail of this hook only.

```ts
'use client';

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';

// Private — only used by usePushSubscription
async function registerPushSubscription(): Promise<void> {
  const registration = await navigator.serviceWorker.register('/sw.js');
  const existing = await registration.pushManager.getSubscription();
  if (existing) return; // already subscribed on this device

  const sub = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  });

  const { endpoint, keys } = sub.toJSON();
  await fetch('/api/push-subscription', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint, keys }),
  });
}

export function usePushSubscription() {
  const { data: session } = useSession();

  useEffect(() => {
    if (!session?.user?.id) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    if (Notification.permission !== 'granted') return;
    if (localStorage.getItem('desktopNotifications') !== 'true') return;

    registerPushSubscription();
  }, [session?.user?.id]);
}
```

Mount once in `app/(app)/layout.tsx` — it's a no-op if permission hasn't been granted or `localStorage` flag isn't set.

---

### 6. Sending pushes from server actions

Extend `lib/notifications.ts` to fan out push notifications alongside the DB insert:

```ts
import { db } from '@/lib/db';
import { sendPushNotification } from '@/lib/web-push';
import { notificationNavMap } from '@/lib/notification-nav-map';
import type { NotificationType } from '@prisma/client';

export async function createNotification(
  userId: string,
  type: NotificationType,
  message: string,
  relatedId?: string,
): Promise<void> {
  // 1. Write to DB (Supabase Realtime picks this up for in-tab notifications)
  await db.notification.create({
    data: { userId, type, message, relatedId },
  });

  // 2. Fan out to all push subscriptions for this user (other devices)
  const subscriptions = await db.pushSubscription.findMany({
    where: { userId },
  });

  await Promise.allSettled(
    subscriptions.map((sub) =>
      sendPushNotification(sub, {
        title: 'PairWaddle',
        body: message,
        tag: type,
        url: notificationNavMap[type] ?? '/dashboard',
      }),
    ),
  );
}
```

`Promise.allSettled` ensures a failed push (expired subscription, browser uninstalled) doesn't throw and block the server action.

---

### 7. Clean up expired subscriptions

When `web-push` gets a 410 Gone response from the push service, the subscription is expired and should be deleted. Cleanup is lazy — it happens on the next push attempt, not immediately when the user uninstalls the browser or revokes permission.

```ts
// In lib/web-push.ts
export async function sendPushNotification(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
): Promise<void> {
  try {
    await webpush.sendNotification(...);
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'statusCode' in err &&
      (err as { statusCode: number }).statusCode === 410
    ) {
      // Subscription expired — delete it
      await db.pushSubscription.deleteMany({
        where: { endpoint: subscription.endpoint },
      });
    }
    // Other errors (500, network) — let them surface via Promise.allSettled
  }
}
```

---

### 8. Logout cleanup

On logout, unsubscribe the push subscription **before** calling `signOut()`. Without this, the `PushSubscription` row in DB remains tied to the old user — the next person who logs in on the same device would receive their notifications.

```ts
// components/shared/logout-button.tsx
async function handleLogout() {
  // 1. Unsubscribe push on this device
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await fetch('/api/push-subscription', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      await subscription.unsubscribe(); // tells browser to drop the push connection
    }
  }

  // 2. Clear localStorage flag
  localStorage.removeItem('desktopNotifications');

  // 3. Sign out
  await signOut({ callbackUrl: '/' });
}
```

---

### 9. Account deletion cleanup

When a user deletes their account, the `PushSubscription` rows are removed automatically by Prisma's `onDelete: Cascade` on the `User` relation — no extra DB query needed.

However, the browser-side subscription and `localStorage` flag must be cleaned up in `DeleteAccountDialog` before the server action runs, otherwise the browser retains a dangling push connection with no matching DB record.

```ts
// components/profile/delete-account-dialog.tsx — handleDelete()
const handleDelete = async () => {
  setDeleting(true);

  // 1. Delete account (server action — cascades PushSubscription rows in DB)
  const result = await deleteAccount();
  if ('error' in result) {
    toast.error(result.error ?? 'Failed to delete account');
    setDeleting(false);
    setOpen(false);
    return;
  }

  // 2. Unsubscribe push on this device (only after confirmed deletion)
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
    }
  }

  // 3. Clear localStorage flag
  localStorage.removeItem('desktopNotifications');

  await signOut({ callbackUrl: '/' });
};
```

Unlike logout, there's no need to call `DELETE /api/push-subscription` — the `onDelete: Cascade` on `PushSubscription.userId` removes all rows for the user when `db.user.delete()` runs.

---

## Permission flow

```
User toggles "Desktop notifications" on in /profile
        ↓
requestDesktopPermission() → browser prompts
        ↓
Permission granted → localStorage.setItem('desktopNotifications', 'true')
        ↓
usePushSubscription() detects flag + granted permission
        ↓
Registers Service Worker → creates PushSubscription
        ↓
POST /api/push-subscription → saved to DB
        ↓
From now on: server actions can push to this device even when tab is closed
```

---

## Edge cases

| Scenario | Behavior |
|----------|----------|
| User logs out | `LogoutButton` unsubscribes push + deletes DB row + clears `localStorage` before `signOut()` |
| User deletes account | Client unsubscribes SW + clears `localStorage`; `onDelete: Cascade` removes all `PushSubscription` rows automatically |
| User logs in on a second device | New SW registration → new `PushSubscription` saved to DB under same `userId`; both devices receive pushes independently |
| User revokes browser permission | `Notification.permission === 'denied'`; next push attempt gets 410 → subscription lazily cleaned from DB |
| User clears browser storage | `localStorage` flag removed → `usePushSubscription` skips re-registration; user opts in again via profile toggle |
| Subscription expires (browser reinstall, etc.) | `web-push` returns 410 → `sendPushNotification` deletes stale row from DB |
| Multiple tabs open | Service Worker is shared across tabs; `notificationclick` uses `clients.matchAll()` to focus an existing tab rather than opening a new one |
| Tab is already open | Push still fires; `notificationclick` focuses existing tab; Supabase Realtime updates in-app bell simultaneously |

---

## Environment variables

```bash
# .env additions
NEXT_PUBLIC_VAPID_PUBLIC_KEY="<generated>"   # safe to expose — used in browser subscribe()
VAPID_PRIVATE_KEY="<generated>"              # server-side only — never NEXT_PUBLIC_
VAPID_EMAIL="mailto:you@example.com"         # identifies your server to push services
```

Generate with:
```bash
npx web-push generate-vapid-keys
```

---

## Relationship to Supabase Realtime

Push and Supabase Realtime are parallel, independent delivery paths both triggered by `createNotification()`:

| | Supabase Realtime | Push |
|---|---|---|
| Purpose | Updates in-app bell counter + UI | OS desktop popup |
| Works when tab closed | No | Yes |
| Connection owner | `useNotificationsSubscription` hook | Browser + FCM/Mozilla |
| Deduplication | n/a (UI update only) | `tag: type` collapses duplicate popups |

When the tab is open, Supabase Realtime updates the bell instantly. The push arrives slightly later — the browser deduplicates via `tag` so the user sees only one OS popup.
