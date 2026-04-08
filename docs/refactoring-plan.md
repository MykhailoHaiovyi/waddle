# Refactoring Plan — Clean Architecture

Derived from [`clean-architecture.md`](./clean-architecture.md). Each phase is self-contained and safe to ship independently.

---

## Phase 1 — Standardise Error Handling (High Priority · Small Effort)

**Goal:** Every server action returns `Result<T>`. No more mixed throw/return-error patterns.

### Steps

1. **Create `lib/types/result.ts`**
   ```ts
   export type Result<T, E = string> =
     | { ok: true; data: T }
     | { ok: false; error: E };

   export function ok<T>(data: T): Result<T> { return { ok: true, data }; }
   export function err<T>(error: string): Result<T> { return { ok: false, error }; }
   ```

2. **Migrate server actions** — replace all `throw new Error(...)` and bare `return { error: '...' }` with `return err('...')` / `return ok(data)`.
   - `lib/actions/sessions/mutations.ts`
   - `lib/actions/partner-requests/mutations.ts`
   - `lib/actions/partnerships/mutations.ts`
   - `lib/actions/profile/mutations.ts`
   - `lib/actions/matches/queries.ts` (and all other query files)

3. **Update all call sites** — hooks and Server Components that call these actions must check `result.ok` instead of catching or checking `result.error`.

**Definition of done:** `grep -r "throw new Error" lib/actions` returns nothing.

---

## Phase 2 — Move All Mutations to `useMutation` (High Priority · Small Effort)

**Goal:** Every client-side write goes through TanStack Query's mutation system for consistent loading/error state.

### Steps

1. **Audit all event handlers** that call server actions directly with `await action(data)`.

2. **For each mutation, create (or update) a hook** in `hooks/`:
   ```ts
   // hooks/use-log-session.ts
   export function useLogSession() {
     const queryClient = useQueryClient();
     return useMutation({
       mutationFn: (data: LogSessionInput) => logSession(data),
       onSuccess: (result) => {
         if (!result.ok) { toast.error(result.error); return; }
         queryClient.invalidateQueries({ queryKey: ['sessions'] });
         queryClient.invalidateQueries({ queryKey: ['dashboard'] });
       },
     });
   }
   ```

3. **Replace direct `await action()` calls** in components with the hook's `mutate` / `mutateAsync`.

4. **Wire loading state** — use `isPending` from the mutation to disable submit buttons / show spinners.

**Hooks to create/update:**
- `use-log-session.ts`
- `use-confirm-session.ts`
- `use-send-partner-request.ts`
- `use-accept-partner-request.ts`
- `use-reject-partner-request.ts`
- `use-update-profile.ts`

**Definition of done:** No component imports a mutation action directly. All writes flow through a `useMutation` hook.

---

## Phase 3 — Introduce `NotificationService` (Medium Priority · Small Effort)

**Goal:** All `after()` side-effect calls live in one file.

### Steps

1. **Create `lib/services/notification-service.ts`**:
   ```ts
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
     // onPartnerRequestAccepted, onAchievementUnlocked, ...
   };
   ```

2. **Replace scattered `after()` blocks** inside action files with:
   ```ts
   after(() => NotificationService.onSessionLogged(pairSession));
   ```

3. **Use `Promise.allSettled`** (not `Promise.all`) so a failed email does not block push notifications.

**Files to update:**
- `lib/actions/sessions/mutations.ts`
- `lib/actions/partner-requests/mutations.ts`
- Any other action file that calls `sendPushNotification`, `createNotification`, or `sendEmail` directly.

**Definition of done:** No action file imports `sendPushNotification`, `sendEmail`, or `createNotification` directly.

---

## Phase 4 — Add Prefetching to Sessions and Matches Pages (Medium Priority · Small Effort)

**Goal:** Eliminate spinner flash on likely navigation targets.

### Steps

1. **`app/(app)/sessions/page.tsx`** — wrap in `HydrationBoundary` with prefetched sessions:
   ```ts
   const queryClient = getQueryClient();
   await queryClient.prefetchInfiniteQuery({ queryKey: ['sessions'], ... });
   return <HydrationBoundary state={dehydrate(queryClient)}><SessionsClient /></HydrationBoundary>;
   ```

2. **`app/(app)/matches/page.tsx`** — prefetch match list.

3. **`app/(app)/partner/page.tsx`** — prefetch current partnership + pending requests.

4. **Do not add prefetching to** `/onboarding` or any page that is always loaded fresh.

**Definition of done:** Opening Sessions, Matches, and Partner pages shows no spinner on first paint (confirm in Network tab with cache cleared).

---

## Phase 5 — Introduce Repository Layer (Medium Priority · Medium Effort)

**Goal:** All Prisma queries live in `lib/repositories/`. No `db.*` calls outside this directory.

### Steps

1. **Start with the two highest-traffic models:** `session` and `user`.

2. **Create `lib/repositories/session-repository.ts`**:
   - `findDuplicate(userId, data)`
   - `create(tx, userId, data)`
   - `findPendingConfirmations(userId)`
   - `findByPartnership(partnershipId, cursor?)`

3. **Create `lib/repositories/user-repository.ts`**:
   - `findById(id)`
   - `incrementXp(tx, userId, amount)`
   - `updateProfile(userId, data)`

4. **Replace direct `db.*` calls in action files** with repository methods.

5. **Repeat for remaining models** as time allows: `partnership-repository`, `notification-repository`, `partner-request-repository`.

**Definition of done for each repository:** `grep -r "db\.<model>" lib/actions` returns nothing for that model.

---

## Phase 6 — Introduce Service Layer (Low Priority · Large Effort)

**Goal:** Actions become thin (auth + validation only). Business logic moves to `lib/services/`.

### Steps

1. **Create `lib/services/session-service.ts`** — extract orchestration from `logSession`, `confirmSession`, `rejectSession`.

2. **Create `lib/services/partnership-service.ts`** — extract from partner-request and partnership mutations.

3. **Create `lib/services/achievement-service.ts`** — move `checkAndAward` logic here from actions.

4. **Create `lib/services/match-service.ts`** — wrap `computeMatchScore` with DB access.

5. **Update actions** to call `XxxService.method()` and return the result directly.

**Do not rush this phase.** The services are only worth building once repositories exist (Phase 5) and there is clear testing intent.

---

## Final Target Directory Structure

```
lib/
  actions/             # Thin: auth check + validation + call service
  services/            # NEW: orchestration + business rules
    session-service.ts
    partnership-service.ts
    achievement-service.ts
    notification-service.ts
    match-service.ts
  repositories/        # NEW: all Prisma queries
    session-repository.ts
    user-repository.ts
    partnership-repository.ts
    notification-repository.ts
  helpers/             # Pure functions — unchanged
  validations/         # Zod schemas — unchanged
  emails/              # Resend templates — unchanged
  types/
    result.ts          # NEW: Result<T>
```

---

## Execution Order

| Phase | Change | Effort | Impact | Status |
|---|---|---|---|---|
| 1 | Standardise error handling (`Result<T>`) | Small | High | Not started |
| 2 | Move mutations to `useMutation` | Small | High | Not started |
| 3 | Introduce `NotificationService` | Small | Medium | Not started |
| 4 | Add prefetching to sessions/matches | Small | Medium | Not started |
| 5 | Introduce Repository layer | Medium | Medium | Not started |
| 6 | Introduce Service layer | Large | Low (now) / High (at scale) | Not started |

Phases 1–4 can be done in any order. Phase 5 should precede Phase 6.
