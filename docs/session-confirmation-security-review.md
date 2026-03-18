# Session Confirmation — Security & Performance Review

> Branch: `v1-fixes` · Reviewed against `origin/main`

---

## Summary

The session confirmation flow (PENDING → CONFIRMED/REJECTED) introduces several correctness, security, and performance issues. Two of them are critical: concurrent requests can double-award XP to users. The rest range from a bundled dev endpoint to N+1 query patterns.

| # | Severity | File | Issue | Status |
|---|----------|------|-------|--------|
| 1 | Critical | `lib/actions/sessions.ts` | Race condition in `confirmSession` / `rejectSession` | ✅ Fixed |
| 2 | Critical | `lib/actions/sessions.ts` | Auto-confirm race via parallel read paths | ✅ Fixed |
| 3 | High | `lib/actions/dev.ts` | Dev server action reachable in production | ✅ Fixed |
| 4 | High | `components/dev/simulate-partner-session-button.tsx` | Hooks called after conditional return | ✅ Fixed |
| 5 | Medium | `lib/actions/sessions.ts` | Write side-effects inside read queries | Open |
| 6 | Medium | `lib/actions/sessions.ts` | Badge count semantics silently changed | ✅ Intentional |
| 7 | Perf | `lib/actions/sessions.ts` | Sequential N+1 transactions in auto-confirm loop | ✅ Fixed (as part of #2) |
| 8 | Perf | Sessions page mount | `autoConfirmOverdueSessions` fires 2× per load | Open |
| 9 | Perf | `lib/actions/sessions.ts` | Stale gamification inputs in auto-confirm | ✅ Fixed |

---

## Issue 1 — ✅ Fixed: Race Condition in `confirmSession` / `rejectSession`

### What happens

Both actions read the session's current status, check it is `PENDING`, then update it in a separate statement. Two concurrent requests (e.g. double-tap, or two devices) can both pass the check and both proceed to award XP.

```ts
// lib/actions/sessions.ts — confirmSession (simplified)

const pairSession = await db.pairSession.findUnique({ where: { id: sessionId } });

if (pairSession.status !== 'PENDING') return { error: 'Session is not pending' };
// ← window: another request passes here at the same time

await db.$transaction([
  db.pairSession.update({ where: { id: sessionId }, data: { status: 'CONFIRMED' } }),
  db.user.update({ where: { id: logger.id }, data: { xp: newXp } }),   // ← runs twice
  db.user.update({ where: { id: userId }, data: { xp: newXp } }),      // ← runs twice
]);
```

### Fix

Move the status guard inside the transaction using `updateMany` with a `where` clause. Check the affected row count — if 0, the session was already handled by a concurrent request.

```ts
await db.$transaction(async (tx) => {
  const updated = await tx.pairSession.updateMany({
    where: { id: sessionId, status: 'PENDING' },   // atomic: read + write together
    data: { status: 'CONFIRMED', confirmedAt: now },
  });

  if (updated.count === 0) {
    throw new Error('ALREADY_HANDLED');            // caught outside transaction
  }

  // proceed with XP updates only if we won the race
  await tx.user.update({ ... });
  await tx.user.update({ ... });
});
```

Apply the same pattern to `rejectSession`.

**Fix applied:** `confirmSession` switched to an interactive transaction (`$transaction(async tx => ...)`) with `tx.pairSession.updateMany({ where: { id, status: 'PENDING' } })`. Returns `{ error: 'Session is not pending' }` if `count === 0`. `rejectSession` uses `db.pairSession.updateMany` directly with the same guard. The pre-flight `findUnique` status checks were removed — the `updateMany` is now the sole authority.

---

## Issue 2 — ✅ Fixed: Auto-Confirm Race via Parallel Read Paths

### What happens

`autoConfirmOverdueSessions(userId)` is called at the top of both `getSessions` and `getPendingConfirmations`. React Query fires both queries in parallel on page mount. Both functions find the same overdue sessions (still `PENDING`), compute XP from identical stale base values, then both run transactions — resulting in XP and streak being awarded twice per overdue session.

```
Page mount
  ├─ getSessions()           → autoConfirmOverdueSessions() ─┐ both see PENDING
  └─ getPendingConfirmations() → autoConfirmOverdueSessions() ─┘ both award XP
```

### Fix — two steps required

**Step 1:** Make the status transition atomic (same `updateMany` fix as Issue 1) so only one concurrent call wins.

**Step 2:** Remove the auto-confirm side-effect from read queries entirely (see Issue 5). Run it as a scheduled background job instead.

**Fix applied (Step 1):** `autoConfirmOverdueSessions` now uses `db.$transaction(async tx => ...)` with `tx.pairSession.updateMany({ where: { id, status: 'PENDING' } })`. If `count === 0`, the session was already claimed by a concurrent call and user updates are skipped. The sequential `for` loop was also replaced with `Promise.all` so sessions process in parallel instead of one at a time (resolves Issue 7). Step 2 (moving auto-confirm out of reads) remains open as Issue 5.

---

## Issue 3 — ✅ Fixed: Dev Server Action Reachable in Production

### What happens

`lib/actions/dev.ts` exports a `'use server'` action with a runtime `NODE_ENV` guard:

```ts
export async function simulatePartnerSession() {
  if (process.env.NODE_ENV !== 'development') {
    return { error: 'Only available in development' };
  }
  // creates a PairSession as the current user's partner
}
```

Next.js registers every `'use server'` export as a callable POST endpoint regardless of `NODE_ENV`. The runtime check prevents the happy path, but the endpoint still exists and is discoverable in a production bundle. An authenticated user who finds the endpoint URL can call it repeatedly to generate artificial pending sessions for any of their partners.

### Fix

Never ship the file to production. Two options:

**Option A — dynamic import (simplest):**
```ts
// app/(app)/sessions/page.tsx
{process.env.NODE_ENV === 'development' && (
  <div className="mt-3">
    {/* lazy import so the module is tree-shaken in prod */}
    <DevTools />
  </div>
)}
```
```ts
// components/dev/dev-tools.tsx — only imported in dev
'use client';
import { SimulatePartnerSessionButton } from './simulate-partner-session-button';
export function DevTools() { return <SimulatePartnerSessionButton />; }
```
And move `lib/actions/dev.ts` under `lib/actions/dev/` with a `// @ts-ignore next-line` compile guard, or use `next.config` to alias the file to an empty stub in production.

**Option B — API route instead of server action:**
Create `app/api/dev/simulate-session/route.ts` and guard it with:
```ts
if (process.env.NODE_ENV !== 'development') return NextResponse.json({}, { status: 404 });
```
API routes are easier to exclude from builds and monitoring.

**Fix applied:** `app/(app)/sessions/page.tsx` converted to `async` and uses a conditional dynamic import — `process.env.NODE_ENV === 'development' ? await import('@/components/dev/...')  : null`. In production the module is never evaluated, so the `'use server'` action is never registered. The static import at the top of the file was removed.

---

## Issue 4 — ✅ Fixed: React Rules of Hooks Violation

### What happens

`SimulatePartnerSessionButton` returns early before calling hooks:

```ts
// components/dev/simulate-partner-session-button.tsx
export function SimulatePartnerSessionButton() {
  if (process.env.NODE_ENV !== 'development') return null;  // ← early return

  const queryClient = useQueryClient();   // hooks called after conditional
  const [loading, setLoading] = useState(false);
```

React requires hooks to be called in the same order on every render. An early return before hook calls violates this rule. While `NODE_ENV` is a compile-time constant and the branch is effectively dead code in production, the violation is flagged by the React ESLint plugin, can break in strict mode, and will cause issues if a bundler doesn't strip the dead branch.

### Fix

The page already guards the render with `process.env.NODE_ENV === 'development'`, so this component is never mounted in production. Remove the redundant guard from the component itself:

**Fix applied:** The `if (process.env.NODE_ENV !== 'development') return null` early return was removed from `SimulatePartnerSessionButton`. The component now calls hooks unconditionally. The page-level dynamic import (Issue 3 fix) ensures the component is never loaded in production at all.

```ts
export function SimulatePartnerSessionButton() {
  // No early return — hooks must come first
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // ...
}
```

---

## Issue 5 — Medium: Write Side-Effects Inside Read Queries

### What happens

`getSessions` and `getPendingConfirmations` both call `autoConfirmOverdueSessions(userId)` as a side effect before returning data. Read operations should be idempotent — calling them multiple times should not change state.

**Problems this causes:**
- React Query background refetches (on window focus, network reconnect) silently trigger DB writes.
- Hard to reason about when XP is awarded — the trigger is a list fetch, not a user action.
- The two read paths combined cause the race in Issue 2.
- Any future caching layer (ISR, Redis) will skip the side effect entirely.

### Fix

Remove `autoConfirmOverdueSessions` calls from both read functions. Instead, run it as a cron job or on a trusted server event:

```ts
// Option A: cron job via Vercel Cron or similar
// app/api/cron/auto-confirm/route.ts
export async function GET(req: Request) {
  if (req.headers.get('Authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }
  await autoConfirmAllOverdueSessions(); // no userId filter — processes all
  return new Response('ok');
}
```

```ts
// Option B: trigger on app shell load (once per session, not per query)
// app/(app)/layout.tsx
await autoConfirmOverdueSessions(session.user.id);
```

---

## Issue 6 — ✅ Intentional: Badge Count Semantics

### What happens

`awardBadgesForUserAfterConfirm` counts sessions using partnership membership instead of `loggedById`:

```ts
// NEW (after this branch)
const confirmedInPartnership = {
  status: 'CONFIRMED',
  partnership: { OR: [{ user1Id: userId }, { user2Id: userId }] },
};
db.pairSession.count({ where: confirmedInPartnership });
// → counts ALL confirmed sessions in any partnership the user belongs to
//   including sessions logged BY THE PARTNER

// OLD (before this branch, in fire-and-forget block)
db.pairSession.count({ where: { loggedById: userId } });
// → counts only sessions the user personally logged
```

This inflates `totalSessions` counts and can unlock badges like `first-session`, `dedicated`, `centurion` earlier than intended.

### Resolution

Intentional. Badge counts are participation-based — a session counts toward both the logger and the confirmer. The query `{ status: 'CONFIRMED', partnership: { OR: [{ user1Id }, { user2Id }] } }` is correct by design.

---

## Issue 7 — Performance: Sequential N+1 Transactions in Auto-Confirm Loop

### What happens

```ts
// lib/actions/sessions.ts — autoConfirmOverdueSessions
for (const ps of overdue) {
  await db.$transaction([   // ← one round-trip per session, sequential
    db.pairSession.update(...),
    db.user.update(...),    // logger
    db.user.update(...),    // partner
  ]);
}
```

If there are N overdue sessions, this makes N sequential database round-trips. On a remote DB (e.g. Supabase), each round-trip adds ~20–50ms latency. 10 overdue sessions = 200–500ms added to the page load.

### Fix

Run transactions in parallel:

```ts
await Promise.all(
  overdue.map((ps) =>
    db.$transaction([
      db.pairSession.updateMany({
        where: { id: ps.id, status: 'PENDING' },   // atomic guard
        data: { status: 'CONFIRMED', confirmedAt: now },
      }),
      db.user.update({ where: { id: ps.loggedBy.id }, data: { ... } }),
      db.user.update({ where: { id: partnerId }, data: { ... } }),
    ]),
  ),
);
```

For very large backlogs, consider a single batch `updateMany` for the session status and separate user updates grouped by userId to avoid conflicting writes.

---

## Issue 8 — Performance: Auto-Confirm Fires 2× Per Page Load

### What happens

`autoConfirmOverdueSessions` runs inside both `getSessions` and `getPendingConfirmations`. Both queries are fired in parallel by React Query on the sessions page mount. Every page load triggers the auto-confirm query set twice:

```
Per page load (sessions page):
  getSessions()              → autoConfirmOverdueSessions → N × (findMany + transaction)
  getPendingConfirmations()  → autoConfirmOverdueSessions → N × (findMany + transaction)  ← duplicate
```

For a user with N overdue sessions this means 2×(1 + N) extra DB queries on every page load, in addition to the double-award risk from Issue 2.

### Fix

Remove auto-confirm from read queries (Issue 5). If keeping it in the request path temporarily, use a module-level in-memory flag to deduplicate within the same request lifecycle, or move it to the layout which runs once per navigation.

---

## Issue 9 — ✅ Fixed: Stale Gamification Inputs in Auto-Confirm

### What happens

In `autoConfirmOverdueSessions`, user XP and streak are read before the transaction loop, then used to compute gamification inside each iteration:

```ts
// User state fetched once before loop
const overdue = await db.pairSession.findMany({
  include: { loggedBy: { select: { xp, level, streak, ... } } }
});

for (const ps of overdue) {
  const loggerGamification = computeSessionGamification({
    currentXp: logger.xp,     // ← stale if a previous iteration already updated this user
    ...
  });
  await db.$transaction([
    db.user.update({ data: { xp: loggerGamification.newXp } }),
  ]);
}
```

If the same user (`logger`) appears in multiple overdue sessions, the second iteration computes XP from the original stale value, overwriting the first iteration's update with a lower value.

### Fix

Re-fetch user state inside each transaction, or sort and deduplicate overdue sessions by user before processing, or accumulate all XP deltas and apply them in a single update per user.

**Fix applied:** The initial `findMany` now only selects session IDs, type, duration, and partnership user IDs — no gamification fields. Inside each transaction, after the `updateMany` status claim succeeds, both users are fetched via `tx.user.findUniqueOrThrow` (in parallel). Gamification is computed from those fresh values. A shared `userGamificationSelect` const avoids repeating the select shape.

---

## Recommended Fix Order

1. **Issue 1** — Atomic status transition (prevents double XP from user actions)
2. **Issue 2** — Remove auto-confirm from reads + apply atomic guard (prevents double XP from background jobs)
3. **Issue 5** — Move auto-confirm to cron/layout (architectural fix that resolves the trigger)
4. **Issue 3** — Gate dev action out of production bundle
5. **Issue 4** — Fix hooks violation in dev component
6. **Issues 7–9** — Performance cleanup once correctness is restored
7. **Issue 6** — Decide and document badge count semantics
