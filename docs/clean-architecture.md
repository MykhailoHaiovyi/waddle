# Clean Architecture — Waddle

This document audits the current architecture and proposes concrete improvements toward a cleaner, more maintainable structure. It is intentional about trade-offs: not every suggestion needs to be applied immediately, and some are only worth doing as the codebase grows.

---

## Current State

### What is working well

- **Server Actions as the single data layer** — all DB access lives in `lib/actions/`. No Prisma imports in components. Clean boundary.
- **TanStack Query for client caching** — `hooks/` wraps server actions with stale-time tuning and prefetching.
- **Auth boundary at layout level** — `app/(app)/layout.tsx` is the sole auth gate. No middleware drift.
- **Zod validation in `lib/validations/`** — schemas are reused across server actions and forms.
- **Pure business logic separated** — `lib/sessions.ts`, `lib/matching.ts`, `lib/achievements.ts` are pure functions, no DB access.

### What needs attention

| Issue | Impact |
|---|---|
| Server actions mix data access, business logic, and side effects | Hard to test, hard to reason about |
| Inconsistent error handling (throw vs return `{ error }`) | Unpredictable error flows in components |
| No clear query vs mutation separation in server actions | Makes caching and invalidation harder |
| `after()` side effects scattered inside actions | Background jobs invisible and untraceable |
| Prefetching is inconsistent across pages | Some pages flash spinners, some don't |
| Silent failures in batch/loop operations | Bugs go unnoticed in production |

---

## Layer Model

The project currently has these implicit layers. Making them explicit is the main recommendation.

```
┌──────────────────────────────────────────────┐
│  UI Layer                                    │
│  app/(app)/*   components/*                  │
│  No data fetching. No business logic.        │
├──────────────────────────────────────────────┤
│  Hook Layer                                  │
│  hooks/*                                     │
│  TanStack Query wrappers only.               │
│  Call server actions. No logic.              │
├──────────────────────────────────────────────┤
│  Action Layer  ← currently does too much     │
│  lib/actions/*                               │
│  Auth check → validate input → call service  │
│  → return result. No DB access directly.     │
├──────────────────────────────────────────────┤
│  Service Layer  ← missing today              │
│  lib/services/*                              │
│  Orchestrates business logic.               │
│  Calls repositories. Handles side effects.  │
├──────────────────────────────────────────────┤
│  Repository Layer  ← missing today           │
│  lib/repositories/*                          │
│  All Prisma queries. No logic.              │
├──────────────────────────────────────────────┤
│  Infrastructure Layer                        │
│  lib/db.ts, lib/supabase/*, lib/emails/*    │
│  lib/web-push.ts                            │
│  External systems. No business logic.        │
└──────────────────────────────────────────────┘
```

---

## The Core Problem: Actions Do Too Much

Take `logSession()` in `lib/actions/sessions/mutations.tsx` as an example. It currently:

1. Checks auth
2. Validates input with Zod
3. Checks for duplicate sessions
4. Creates a `PairSession` in the DB
5. Runs a `$transaction` updating both users' XP
6. Checks achievement conditions and awards badges
7. Sends email notifications via Resend
8. Creates in-app notifications
9. Schedules push notifications via `after()`

That is 9 responsibilities in one function. Testing any one of them requires standing up the whole chain.

---

## Recommendation 1 — Introduce a Service Layer

Extract orchestration logic from actions into `lib/services/`. Actions become thin: auth check + input validation + call service + return result.

**Before (today):**
```typescript
// lib/actions/sessions/mutations.tsx
export async function logSession(data: LogSessionInput) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('UNAUTHORIZED');

  const parsed = logSessionSchema.safeParse(data);
  if (!parsed.success) return { error: 'Invalid input' };

  const existing = await db.pairSession.findFirst({ where: { ... } });
  if (existing) return { error: 'Session already exists' };

  await db.$transaction(async (tx) => {
    const pairSession = await tx.pairSession.create({ ... });
    await tx.user.update({ where: { id: userId }, data: { xp: { increment: xpGained } } });
    await awardAchievements(userId, tx);
  });

  after(async () => {
    await sendSessionEmail(partnerEmail, ...);
    await createNotification(userId, ...);
    await sendPushNotification(userId, ...);
  });
}
```

**After (proposed):**
```typescript
// lib/actions/sessions/mutations.ts
export async function logSession(data: LogSessionInput) {
  const session = await auth();
  if (!session?.user?.id) return { error: 'UNAUTHORIZED' };

  const parsed = logSessionSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.flatten() };

  return SessionService.log(session.user.id, parsed.data);
}

// lib/services/session-service.ts
export const SessionService = {
  async log(userId: string, data: ValidatedLogSessionInput) {
    const existing = await SessionRepository.findDuplicate(userId, data);
    if (existing) return { error: 'Session already logged for this period' };

    const pairSession = await db.$transaction(async (tx) => {
      const ps = await SessionRepository.create(tx, userId, data);
      const xp = calculateXp(ps);
      await UserRepository.incrementXp(tx, userId, xp);
      await UserRepository.incrementXp(tx, data.partnerId, xp);
      await AchievementService.checkAndAward(tx, [userId, data.partnerId]);
      return ps;
    });

    after(() => NotificationService.onSessionLogged(pairSession));
    return { data: pairSession };
  },
};
```

**Benefits:**
- Actions are testable without the service (just test auth + validation)
- Services are testable by injecting a mocked repository
- Side effects are in one place (`NotificationService.onSessionLogged`)

---

## Recommendation 2 — Introduce a Repository Layer

All Prisma calls should live in `lib/repositories/`. Services never call `db.*` directly.

```typescript
// lib/repositories/session-repository.ts
export const SessionRepository = {
  async findDuplicate(userId: string, data: { partnerId: string; date: Date }) {
    return db.pairSession.findFirst({
      where: {
        AND: [
          { OR: [{ loggedById: userId }, { partnerId: userId }] },
          { OR: [{ loggedById: data.partnerId }, { partnerId: data.partnerId }] },
          { date: data.date },
        ],
      },
    });
  },

  async create(tx: PrismaTx, userId: string, data: ValidatedLogSessionInput) {
    return tx.pairSession.create({
      data: { loggedById: userId, ...data },
      include: { loggedBy: true, partner: true },
    });
  },

  async findPendingConfirmations(userId: string) {
    return db.pairSession.findMany({
      where: { partnerId: userId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
    });
  },
};
```

**Benefits:**
- All DB queries in one place — easy to audit, grep, optimise
- Services can be tested with a fake/stub repository
- Prisma schema changes have a clear blast radius (only repositories change)

---

## Recommendation 3 — Standardise Error Handling

Today, actions either throw or return `{ error: string }`. This makes error handling in hooks and components unpredictable.

**Adopt one pattern everywhere:**

```typescript
// lib/types/result.ts
export type Result<T, E = string> =
  | { ok: true; data: T }
  | { ok: false; error: E };

export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function err<T>(error: string): Result<T> {
  return { ok: false, error };
}
```

```typescript
// lib/actions/sessions/mutations.ts
export async function logSession(data: LogSessionInput): Promise<Result<PairSession>> {
  const session = await auth();
  if (!session?.user?.id) return err('UNAUTHORIZED');

  const parsed = logSessionSchema.safeParse(data);
  if (!parsed.success) return err('INVALID_INPUT');

  return SessionService.log(session.user.id, parsed.data);
}
```

```typescript
// hooks/use-sessions.ts
const { mutateAsync } = useMutation({
  mutationFn: logSession,
  onSuccess: (result) => {
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    queryClient.invalidateQueries({ queryKey: ['sessions'] });
  },
});
```

**Benefit:** Every action returns `Result<T>`. Hooks check `result.ok`. No uncaught throws.

---

## Recommendation 4 — Separate Queries from Mutations in Hooks

Today, mutations are called with plain `await action(data)` directly from event handlers. This bypasses TanStack Query's mutation tracking.

**Adopt `useMutation` for all writes:**

```typescript
// hooks/use-log-session.ts
export function useLogSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: LogSessionInput) => logSession(data),
    onSuccess: (result) => {
      if (!result.ok) return;
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
```

**Benefit:** Loading and error state from `isPending` / `isError`. Automatic retry handling. Consistent pattern across the codebase.

---

## Recommendation 5 — Consolidate Side Effects into a NotificationService

Currently, `after()` calls are scattered inside individual action files. A dedicated `NotificationService` consolidates all side effects:

```typescript
// lib/services/notification-service.ts
export const NotificationService = {
  async onSessionLogged(session: PairSessionWithUsers) {
    await Promise.allSettled([
      createInAppNotification(session.partnerId, 'SESSION_LOGGED', session.id),
      sendSessionEmail(session.partner.email, session),
      sendPushIfSubscribed(session.partnerId, 'New session logged'),
    ]);
  },

  async onPartnerRequestSent(request: PartnerRequestWithUsers) {
    await Promise.allSettled([
      createInAppNotification(request.toId, 'PARTNER_REQUEST', request.id),
      sendPushIfSubscribed(request.toId, `${request.from.name} wants to pair with you`),
    ]);
  },
};
```

Use `Promise.allSettled` (not `Promise.all`) so a failed email doesn't block push notifications.

---

## Recommendation 6 — Consistent Prefetching Strategy

Dashboard is the only page that prefetches on the server. All other pages load client-side with spinners. Adopt one rule:

**Rule:** Server Components prefetch if the page is a likely navigation destination from the current page.

```typescript
// app/(app)/sessions/page.tsx
export default async function SessionsPage() {
  const queryClient = getQueryClient();
  await queryClient.prefetchInfiniteQuery({
    queryKey: ['sessions'],
    queryFn: ({ pageParam }) => getSessions({ cursor: pageParam }),
    initialPageParam: undefined,
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SessionsClient />
    </HydrationBoundary>
  );
}
```

Pages that are always loaded fresh (e.g., `/onboarding`) don't need prefetching.

---

## Recommended Directory Structure

```
lib/
  actions/           # Thin: auth check + validation + call service
    sessions/
      mutations.ts   # logSession, confirmSession, rejectSession
      queries.ts     # getSessions, getPendingConfirmations
    matches/
    partnerships/
    partner-requests/
    ...

  services/          # NEW: orchestration + business rules
    session-service.ts
    partnership-service.ts
    achievement-service.ts
    notification-service.ts
    match-service.ts

  repositories/      # NEW: all Prisma queries
    session-repository.ts
    user-repository.ts
    partnership-repository.ts
    notification-repository.ts
    ...

  helpers/           # Pure functions (keep as-is)
    sessions.ts      # XP math, streak calculation
    matching.ts      # computeMatchScore
    achievements.ts  # badge logic
    ...

  validations/       # Zod schemas (keep as-is)
  emails/            # Resend templates (keep as-is)
  constants/         # App constants (keep as-is)
  types/
    result.ts        # NEW: Result<T> type
```

---

## What NOT to Change

- **Server Actions as the transport layer** — this is correct for Next.js. No need for REST API routes.
- **TanStack Query in hooks** — correct pattern. Keep custom hooks as wrappers.
- **Zustand for realtime subscriptions** — appropriate for that use case.
- **Auth boundary in layout** — do not move to middleware.
- **Zod schemas in `lib/validations/`** — keep shared between actions and forms.

---

## Prioritised Backlog

| Priority | Change | Effort | Impact |
|---|---|---|---|
| High | Standardise error handling with `Result<T>` | Small | High — eliminates entire class of runtime errors |
| High | Move all mutations to `useMutation` in hooks | Small | High — consistent loading/error state in UI |
| Medium | Extract repositories (start with `session`, `user`) | Medium | Medium — cleaner actions, testable queries |
| Medium | Introduce `NotificationService` | Small | Medium — side effects visible in one place |
| Medium | Add server-side prefetching to sessions/matches pages | Small | Medium — eliminates spinner flash |
| Low | Introduce `SessionService`, `PartnershipService` | Large | Low short-term, high at scale — enables unit tests |

---

## Summary

The architecture is in good shape for an early-stage product. The main structural gap is that `lib/actions/` currently acts as the service and repository layer combined, making testing and reasoning about side effects harder than necessary.

The highest-leverage changes are small: standardise error handling with `Result<T>` and move mutations to `useMutation`. The repository/service split is the bigger structural improvement — worth doing once the codebase grows beyond its current size or when unit tests become a priority.
