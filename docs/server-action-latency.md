# Server Action Latency

**Scope:** Dashboard page and all authenticated server actions.
**Observed:** 248–784 ms server wait time per request against an otherwise empty database (3 users), confirmed via HAR analysis of `localhost:3000/dashboard`.

---

## Issues & Fixes

### 1. `lib/auth.ts` — Database session strategy causes a DB round-trip on every `auth()` call

**Location:** `lib/auth.ts:33`
**Severity:** High — the single largest contributor to server action latency on any authenticated page.

**Problem:**
```ts
session: { strategy: 'database' },
```
Auth.js with `strategy: 'database'` validates sessions by querying the DB on every `auth()` call:
```sql
SELECT * FROM "Session"
JOIN "User" ON "Session"."userId" = "User"."id"
WHERE "Session"."sessionToken" = $1
  AND "Session"."expires" > NOW()
```
Every server action calls `await auth()` at its top. With a remote hosted DB, each query adds ~50–200 ms of network latency. On the dashboard alone, 7 server actions fire in parallel on mount — all 7 independently validate the session.

**Fix:** Switch to `strategy: 'jwt'`. The session is stored in a signed cookie; `auth()` verifies the JWT signature locally with no DB call. The `PrismaAdapter` stays in place for OAuth sign-in/account linking.

`lib/auth.ts`:
```ts
session: { strategy: 'jwt' },
callbacks: {
  async jwt({ token, user }) {
    if (user) {
      token.id = user.id;
    }
    return token;
  },
  session({ session, token }) {
    session.user.id = token.id as string;

    const secret = process.env.SUPABASE_JWT_SECRET;
    if (secret) {
      session.user.supabaseAccessToken = makeSupabaseJWT(token.id as string, secret);
    }
    return session;
  },
},
```

`types/next-auth.d.ts` — extend `JWT` to match:
```ts
declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
  }
}
```

**`onboardingCompleted` — do not embed in JWT.**
With database sessions, the `session()` callback receives the full User row from PrismaAdapter so `onboardingCompleted` is always fresh. With JWT, embedding it in the token causes stale reads: if the user completes onboarding, the token still carries `false` until they re-authenticate.

Instead, read `onboardingCompleted` directly from the DB in `app/(app)/layout.tsx` after `auth()` resolves the user ID:

```ts
const session = await auth();
if (!session) redirect('/');

const user = await db.user.findUnique({
  where: { id: session.user.id },
  select: { onboardingCompleted: true },
});

if (!user?.onboardingCompleted) redirect('/onboarding');
```

This is a single indexed primary-key lookup (~few ms) and is always accurate. `onboardingCompleted` is removed from the JWT and the `Session` type augmentation entirely.

**Trade-offs of JWT strategy:**
- Sessions cannot be revoked server-side without a blocklist (acceptable — GitHub OAuth only, expiry can be tightened via `session.maxAge`)
- Any other user fields added to the token in the future will have the same stale-data risk — keep the JWT payload minimal (just `id`)
- `supabaseAccessToken` is regenerated on every `session()` callback call, which with JWT only fires on token refresh — the embedded token can go stale within its 1-hour expiry window before the Next Auth session rotates

---

### 2. `components/dashboard/dashboard-client.tsx` — 7 parallel server actions fired on every mount

**Location:** `components/dashboard/dashboard-client.tsx`, `components/layout/`, `hooks/`
**Severity:** Medium — 7 separate HTTP POST round-trips on every dashboard load even after fixing issue 1.

**Problem:**
On dashboard mount the client fires 7 independent server actions simultaneously:

| Hook | Action | Post data |
|---|---|---|
| `useDashboardStats` | `getDashboardStats` | `[]` |
| `useRecentSessions` | `getSessions(3, 0)` | `[3,0]` |
| `useSuggestedMatches` | `getMatches(2, false)` | `[2,false]` |
| `useRequestCount` | `getIncomingRequestCount` | `[]` |
| `usePendingConfirmations` | `getPendingConfirmations` | `[]` |
| `useNotifications` | `getNotifications` | `[]` |
| *(layout hook)* | *(one more action)* | `[]` |

Each is a separate POST to `/dashboard` with its own TCP round-trip, auth check, and DB query. HAR shows all 7 taking 248–784 ms server wait time against an empty DB.

`app/(app)/dashboard/page.tsx` already prefetches `getDashboardStats` server-side, but the remaining 6 queries are left to the client.

**Fix:** Extend the server prefetch to cover all dashboard data needs. Note: `notificationsQueryKey` must be inlined as `['notifications']` — importing it from `hooks/use-notifications.ts` (a `'use client'` module) causes the key to be unresolvable in a server component, resulting in a TanStack Query string-key warning.

```ts
// app/(app)/dashboard/page.tsx
export default async function DashboardPage() {
  const queryClient = getQueryClient();

  await Promise.all([
    queryClient.prefetchQuery({ queryKey: dashboardStatsKey,       queryFn: getDashboardStats }),
    queryClient.prefetchQuery({ queryKey: recentSessionsKey,       queryFn: () => getSessions(3, 0) }),
    queryClient.prefetchQuery({ queryKey: suggestedMatchesKey,     queryFn: () => getMatches(2, false) }),
    queryClient.prefetchQuery({ queryKey: ['notifications'],       queryFn: getNotifications }),
    queryClient.prefetchQuery({ queryKey: requestCountQueryKey,    queryFn: getIncomingRequestCount }),
    queryClient.prefetchQuery({ queryKey: pendingConfirmationsKey, queryFn: getPendingConfirmations }),
  ]);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <DashboardClient />
    </HydrationBoundary>
  );
}
```

All queries run in parallel on the server in the same render pass — one auth check, one DB connection, no client POST actions on mount. Subsequent stale-time expirations still trigger individual client-side refetches as before.

---

## Implementation Order

| Step | File(s) | Change |
|---|---|---|
| 1 | `lib/auth.ts` | Switch `strategy: 'database'` → `strategy: 'jwt'`; remove `onboardingCompleted` from JWT payload |
| 2 | `types/next-auth.d.ts` | Remove `onboardingCompleted` from `Session` and `JWT` augmentations; keep only `id` in `JWT` |
| 3 | `app/(app)/layout.tsx` | Replace `session.user.onboardingCompleted` check with a direct `db.user.findUnique` call |
| 4 | `app/(app)/dashboard/page.tsx` | Extend server prefetch to cover all 6 dashboard queries |
