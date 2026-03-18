# Presence — Real-time Online Status

Technical design for upgrading `OnlineDot` from a static `lastActiveAt` snapshot to live presence via Supabase Realtime.

---

## Current behavior

`OnlineDot` receives `lastActiveAt: string | null` and derives status purely from the age of that timestamp:

| Status | Condition |
|--------|-----------|
| online | < 5 min ago |
| away | < 24 h ago |
| offline | ≥ 24 h or null |

The value is fetched once at page load. It never updates while the user is on the page.

---

## Proposed approach

Supabase Realtime ships a built-in **Presence** feature. When a client calls `.track()` on a channel, the server maintains a map of all currently connected clients and their state. Any client subscribed to the same channel receives `sync`, `join`, and `leave` events when the map changes.

We already open a Supabase WebSocket for notifications (`notification-store.ts`). Presence rides on the same underlying connection — it just uses a different channel and the `.track()` / `.on('presence', ...)` API instead of `.on('postgres_changes', ...)`.

### Status rules (updated)

| Status | Source | Condition |
|--------|--------|-----------|
| online | Presence map | User's id is in the relevant room map |
| away | `lastActiveAt` (DB) | Not in map AND `lastActiveAt` < 24 h ago |
| offline | `lastActiveAt` (DB) | Not in map AND `lastActiveAt` ≥ 24 h or null |

Presence takes priority. `lastActiveAt` is the fallback for users not currently connected.

---

## Channel design — room-based presence

Rather than one `presence:global` channel (all users, unbounded) or per-user channels (N channels, hits the 200-channel limit on the free tier), use **two context-scoped rooms**:

| Channel | Who joins | Who reads it |
|---------|-----------|--------------|
| `presence:partners` | Every user with at least one active partnership | Partners page — filter map to your partner IDs |
| `presence:matching` | Every user currently on `/matches` | Matches page — filter map to visible match candidate IDs |

Each user joins only the room relevant to their current context. The maps are bounded to users actively in that context, not the whole platform. Both channels share the same WebSocket.

### No DB changes needed

Presence is entirely in-memory on the Supabase Realtime server. No tables, no RLS policies, no publications required. `lastActiveAt` on the `User` model already exists and continues to serve as the offline fallback — no schema changes needed.

---

## Implementation plan

### Step 0 — Extract shared Supabase singleton

`notification-store.ts` already creates a browser client but doesn't export it. Both stores need the same instance — a new client would open a second WebSocket.

Extract it into `lib/supabase/browser-client.ts`:

```ts
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

// Single instance shared by all stores. Import this, never call
// createSupabaseBrowserClient() directly in store files.
export const supabaseBrowser = createSupabaseBrowserClient();
```

Then update `notification-store.ts` to import from here instead of calling `createSupabaseBrowserClient()` directly:

```ts
// Before:
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
const supabase = createSupabaseBrowserClient();

// After:
import { supabaseBrowser as supabase } from '@/lib/supabase/browser-client';
```

---

### Step 1 — Presence store

Create `store/presence-store.ts`. The store manages two named channels and exposes a single `onlineUserIds` set that is the union of both.

```ts
import type { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';

import { supabaseBrowser as supabase } from '@/lib/supabase/browser-client';

type RoomName = 'partners' | 'matching';

const channels: Partial<Record<RoomName, RealtimeChannel>> = {};

function buildChannel(room: RoomName, userId: string, onSync: () => void) {
  const ch = supabase
    .channel(`presence:${room}`, { config: { presence: { key: userId } } })
    .on('presence', { event: 'sync' }, onSync)
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await ch.track({ userId, onlineAt: Date.now() });
      }
    });
  return ch;
}

interface PresenceStore {
  onlineUserIds: Set<string>;
  joinRoom: (room: RoomName, userId: string) => void;
  leaveRoom: (room: RoomName) => void;
}

export const usePresenceStore = create<PresenceStore>((set, get) => ({
  onlineUserIds: new Set(),

  joinRoom: (room, userId) => {
    if (channels[room]) return; // already subscribed

    channels[room] = buildChannel(room, userId, () => {
      // Recompute the union of all active room maps on every sync
      const ids = new Set<string>();
      for (const ch of Object.values(channels)) {
        if (!ch) continue;
        for (const key of Object.keys(ch.presenceState())) {
          ids.add(key);
        }
      }
      set({ onlineUserIds: ids });
    });
  },

  leaveRoom: (room) => {
    const ch = channels[room];
    if (ch) {
      supabase.removeChannel(ch);
      delete channels[room];
    }
    // Recompute after leaving
    const ids = new Set<string>();
    for (const ch of Object.values(channels)) {
      if (!ch) continue;
      for (const key of Object.keys(ch.presenceState())) {
        ids.add(key);
      }
    }
    set({ onlineUserIds: ids });
  },
}));
```

**Notes:**
- The Presence key is the `userId` string. `presenceState()` returns an object keyed by the presence key, so `Object.keys(state)` gives online user IDs for that room.
- `.track()` must be called after `SUBSCRIBED`, not before.
- No auth token needed for Presence (unlike `postgres_changes` which requires a JWT).
- `supabase` is the shared singleton from `lib/supabase/browser-client.ts` — same instance as `notification-store.ts`. All channels share one WebSocket.

---

### Step 2 — Join/leave rooms at the right boundaries

Instead of a single `PresenceProvider` at the app layout level, each page joins its room on mount and leaves on unmount.

**Partners page** — `app/(app)/partner/page.tsx` (or its client component):

```tsx
'use client';

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { usePresenceStore } from '@/store/presence-store';

// At the top of the partners client component:
const { data: session } = useSession();
const joinRoom = usePresenceStore((s) => s.joinRoom);
const leaveRoom = usePresenceStore((s) => s.leaveRoom);

useEffect(() => {
  if (session?.user?.id) joinRoom('partners', session.user.id);
  return () => leaveRoom('partners');
}, [session?.user?.id]);
```

**Matches page** — same pattern, room name `'matching'`.

---

### Step 3 — Update `OnlineDot`

Extend `OnlineDot` to accept an optional `isOnline` prop that short-circuits the `lastActiveAt` logic. The component stays a pure display component — the parent passes the boolean, `OnlineDot` never reads the store directly.

```tsx
type OnlineDotProps = {
  lastActiveAt: string | null;
  isOnline?: boolean;
  className?: string;
};

function getStatus(lastActiveAt: string | null, isOnline?: boolean) {
  if (isOnline) return 'online';
  if (!lastActiveAt) return 'offline';
  const diff = Date.now() - new Date(lastActiveAt).getTime();
  const mins = diff / 60_000;
  if (mins < 5) return 'online';
  if (mins < 1440) return 'away';
  return 'offline';
}
```

---

### Step 4 — Update call sites

Both `MatchCard` and `PartnerCard` are already `'use client'`. Add a `usePresenceStore` selector:

```tsx
import { usePresenceStore } from '@/store/presence-store';

const onlineUserIds = usePresenceStore((s) => s.onlineUserIds);

<OnlineDot
  lastActiveAt={match.lastActiveAt as string | null}
  isOnline={onlineUserIds.has(match.id)}
/>
```

---

### Step 5 — Keep `lastActiveAt` fresh

Presence covers who is online right now. `lastActiveAt` is the fallback for the away/offline states. When a user loads the app, a server action (or `PATCH /api/users/me`) should update `lastActiveAt`. If this isn't already happening, add a fire-and-forget call in the `(app)/layout.tsx` on mount.

---

## Files to create or modify

| File | Action |
|------|--------|
| `lib/supabase/browser-client.ts` | Create — shared singleton; both stores import from here |
| `store/notification-store.ts` | Modify — import `supabaseBrowser` instead of calling `createSupabaseBrowserClient()` |
| `store/presence-store.ts` | Create — Zustand store with `joinRoom` / `leaveRoom` |
| `components/shared/online-dot.tsx` | Modify — accept `isOnline?: boolean` prop |
| `components/matches/match-card.tsx` | Modify — pass `isOnline` from store |
| `components/partners/partner-card.tsx` | Modify — pass `isOnline` from store |
| `app/(app)/partner/page.tsx` (or client component) | Modify — `joinRoom('partners')` on mount |
| `app/(app)/matches/page.tsx` (or client component) | Modify — `joinRoom('matching')` on mount |

---

## What NOT to do

- **Don't use a single `presence:global` channel.** The map grows with all platform users and every client receives every join/leave event.
- **Don't create per-user channels.** You'd need one channel per visible user. The free tier allows 200 concurrent channels per client.
- **Don't reuse the notifications channel for Presence.** Notifications use `postgres_changes` on a user-scoped channel. Presence needs a shared channel. Mixing them is fragile.
- **Don't poll `lastActiveAt`** as an alternative. Polling adds DB load and is less accurate.
- **Don't track presence from Server Components.** Presence requires a live WebSocket; it's client-only.

---

## Limitations

- If a user has multiple tabs open, they stay online as long as at least one tab is active. When the last tab closes, they drop from the map within a few seconds (Supabase heartbeat interval).
- Presence state is not persisted — after a page reload, the map rebuilds as clients reconnect. There's no flash of incorrect state because `isOnline` defaults to `undefined`, which falls through to the `lastActiveAt` logic.
- A user on `/matches` will appear online to other users on `/matches` via `presence:matching`, but not to a user viewing partners via `presence:partners`. This is intentional — the rooms are scoped to context.
