# Notification Security: Supabase RLS + next-auth JWT

## Problem

The current setup uses:
- `GRANT SELECT ON "Notification" TO anon` — any client with the public `NEXT_PUBLIC_SUPABASE_ANON_KEY` can query the entire `Notification` table via Supabase's REST or Realtime APIs.
- Client-side filtering (`if (n.userId !== userId) return`) in the Realtime subscription — this only prevents the app from *displaying* other users' notifications; it does not prevent delivery.

Anyone who knows the anon key (it's in the browser bundle) can run:
```
GET https://<project>.supabase.co/rest/v1/Notification
apikey: <anon-key>
```
and read every notification row in the database.

---

## Solution

Enable **Row Level Security (RLS)** on the `Notification` table and add a policy that allows a user to select only their own rows. Since the app uses **next-auth** (not Supabase Auth), the Supabase client in the browser is always `anon` and `auth.uid()` returns `null` by default. To make `auth.uid()` return the correct user ID, we generate a **Supabase-compatible JWT** server-side (in the next-auth session callback) and pass it to the browser Supabase client before subscribing to Realtime.

### How it works

```
next-auth session callback (server)
  → generates HS256 JWT { sub: userId, role: 'authenticated' }
  → signed with SUPABASE_JWT_SECRET
  → stored in session.user.supabaseAccessToken

Browser (use-notifications hook)
  → calls supabase.auth.setSession({ access_token: supabaseAccessToken })
  → supabase client now sends Bearer <jwt> on every request
  → Supabase verifies JWT with SUPABASE_JWT_SECRET
  → auth.uid() returns userId from JWT sub claim

Supabase RLS policy on Notification
  → USING ((auth.uid())::text = "userId")
  → user can only SELECT their own rows
  → Realtime events are also filtered by RLS — only delivered to the correct user
```

With RLS enabled, the `filter: userId=eq.${id}` in the Realtime subscription becomes optional (RLS enforces it server-side). The existing client-side check can be removed entirely.

---

## Required changes

### 1. Environment variable

Add to `.env.local` and `.env.example`:
```
SUPABASE_JWT_SECRET="<jwt-secret>"
```

Get the value from: **Supabase dashboard → Settings → API → JWT Secret**.

This is a server-only variable (no `NEXT_PUBLIC_` prefix). It must never reach the browser.

---

### 2. `lib/auth.ts` — generate Supabase JWT in session callback

Uses Node's built-in `node:crypto` — no extra dependency needed.

```ts
import { createHmac } from 'node:crypto';

function makeSupabaseJWT(userId: string, secret: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, role: 'authenticated', iat: now, exp: now + 3600 }),
  ).toString('base64url');
  const sig = createHmac('sha256', secret)
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${sig}`;
}
```

In the `session` callback:
```ts
callbacks: {
  async session({ session, user }) {
    session.user.id = user.id;
    session.user.onboardingCompleted = (user as any).onboardingCompleted ?? false;

    const secret = process.env.SUPABASE_JWT_SECRET;
    if (secret) {
      session.user.supabaseAccessToken = makeSupabaseJWT(user.id, secret);
    }

    return session;
  },
},
```

The token expires in 1 hour, matching the next-auth session refresh cycle.

---

### 3. `types/next-auth.d.ts` — extend Session type

```ts
declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      onboardingCompleted: boolean;
      supabaseAccessToken?: string;
    } & DefaultSession['user'];
  }
}
```

---

### 4. `store/notification-store.ts` — authenticate the Supabase client

Update `subscribeRealtime` to accept the token and call `supabase.auth.setSession` before subscribing:

```ts
subscribeRealtime: async (userId, accessToken, onInsert) => {
  if (subscribedUserId === userId) return;

  if (activeChannel) {
    supabase.removeChannel(activeChannel);
  }

  // Authenticate the Supabase client so RLS can resolve auth.uid()
  if (accessToken) {
    await supabase.auth.setSession({ access_token: accessToken, refresh_token: '' });
  }

  activeChannel = supabase
    .channel(`notifications:${userId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'Notification' },
      (payload) => {
        // RLS already ensures only this user's rows are delivered.
        // The userId check below is a defence-in-depth safeguard.
        const n = payload.new as Notification;
        if (n.userId !== userId) return;
        onInsert(n);
      },
    )
    .subscribe((status, err) => {
      if (process.env.NODE_ENV === 'development') {
        console.log('[Notifications] Realtime status:', status, err ?? '');
      }
    });

  subscribedUserId = userId;
},
```

Update the `NotificationStore` interface — `subscribeRealtime` becomes async and gains an `accessToken` parameter:
```ts
subscribeRealtime: (userId: string, accessToken: string | undefined, onInsert: (n: Notification) => void) => Promise<void>;
```

---

### 5. `hooks/use-notifications.ts` — pass the token

```ts
subscribeRealtime(session.user.id, session.user.supabaseAccessToken, (notification) => {
  queryClient.setQueryData(
    notificationsQueryKey,
    (old: Notification[] = []) => [notification, ...old],
  );
  setOptimisticAllRead(false);
});
```

---

### 6. Supabase SQL — enable RLS and add policy

Run in **Supabase dashboard → SQL editor**:

```sql
-- Enable Row Level Security
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;

-- Users can only read their own notifications
CREATE POLICY "users_read_own_notifications"
  ON "Notification"
  FOR SELECT
  USING ((auth.uid())::text = "userId");
```

The `(auth.uid())::text` cast is necessary because `auth.uid()` returns `uuid` and `userId` is `text` (Prisma stores cuid strings).

**After enabling RLS**, the broad `GRANT SELECT TO anon` is no longer a risk — the policy limits what `anon`/`authenticated` roles can see regardless of the grant.

---

## Files changed

| File | Change |
|------|--------|
| `.env.local` / `.env.example` | Add `SUPABASE_JWT_SECRET` |
| `lib/auth.ts` | Add `makeSupabaseJWT` helper; make `session` callback async; set `supabaseAccessToken` |
| `types/next-auth.d.ts` | Add `supabaseAccessToken?: string` to Session |
| `store/notification-store.ts` | `subscribeRealtime` becomes async, accepts `accessToken`, calls `supabase.auth.setSession` |
| `hooks/use-notifications.ts` | Pass `session.user.supabaseAccessToken` to `subscribeRealtime` |
| Supabase SQL | `ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY` + policy |

---

## What does NOT change

- The `NEXT_PUBLIC_SUPABASE_ANON_KEY` stays public — it's safe to expose once RLS is on.
- `createNotification()` in `lib/notifications.ts` is unaffected — it uses Prisma server-side and bypasses RLS entirely.
- All server actions bypass RLS (Prisma uses the `DATABASE_URL` directly, not the Supabase anon/authenticated roles).
- The `refetchInterval: 30_000` polling fallback remains — RLS doesn't affect the TanStack Query fetch path.

---

## Testing after the change

1. Start the dev server and log in.
2. Open browser devtools → Network tab. Find a request to `NEXT_PUBLIC_SUPABASE_URL`. Verify it includes `Authorization: Bearer <token>` header.
3. In Supabase SQL editor, confirm RLS is on: `SELECT relrowsecurity FROM pg_class WHERE relname = 'Notification';` → should return `t`.
4. Try reading the table as anon (without a valid JWT): `GET /rest/v1/Notification` with only the anon key — should return `[]`.
5. Trigger a real notification (log a session with a partner) and confirm it appears in the panel without a page refresh.
