# DB Actions Optimization

**Scope:** `lib/actions/` — all server actions that communicate with the database.
**Goal:** Reduce round-trips, eliminate unnecessary reads, and fix sequential queries that can run in parallel.

---

## Issues & Fixes

### 1. `profile.ts` — Sequential `create` loop for goals

**Location:** `lib/actions/profile.ts:107`
**Severity:** High — N sequential round-trips per profile save.

**Problem:**
```ts
for (const goal of goals) {
  await tx.userGoal.create({
    data: { userId: session.user.id, goal },
  });
}
```
Each iteration awaits individually. For a user with 5 goals that's 5 sequential DB round-trips inside a transaction.

**Fix:**
```ts
await tx.userGoal.createMany({
  data: goals.map((goal) => ({ userId: session.user.id, goal })),
});
```

---

### 2. `sessions.ts` — Sequential independent queries in `logSession`

**Location:** `lib/actions/sessions.ts:62–87`
**Severity:** High — adds one unnecessary serial latency spike on every session log.

**Problem:**
```ts
const partnership = await db.partnership.findUnique({ where: { id: partnershipId }, ... });
// ...membership check...
const user = await db.user.findUniqueOrThrow({ where: { id: userId }, ... });
```
`partnership` and `user` fetches are independent — neither result is used as input to the other query.

**Fix:**
```ts
const [partnership, user] = await Promise.all([
  db.partnership.findUnique({
    where: { id: partnershipId },
    include: {
      user1: { select: { id: true, name: true, image: true } },
      user2: { select: { id: true, name: true, image: true } },
    },
  }),
  db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      xp: true,
      level: true,
      streak: true,
      longestStreak: true,
      lastActiveAt: true,
      timezone: true,
    },
  }),
]);

if (!partnership || (partnership.user1Id !== userId && partnership.user2Id !== userId)) {
  return { error: 'Unauthorized' };
}
```

---

### 3. `dashboard.ts` — Unnecessary read before write in `toggleLooking`

**Location:** `lib/actions/dashboard.ts:102–114`
**Severity:** High — every toggle costs 2 round-trips instead of 1.

**Problem:**
```ts
const user = await db.user.findUnique({
  where: { id: me },
  select: { isLooking: true },
});
if (!user) return null;

await db.user.update({
  where: { id: me },
  data: { isLooking: !user.isLooking },
});

return { isLooking: !user.isLooking };
```
The `findUnique` only exists to invert the boolean. Prisma doesn't natively support boolean toggle in `update`, but a raw query can do it atomically.

**Fix:**
```ts
const [result] = await db.$queryRaw<{ isLooking: boolean }[]>`
  UPDATE "User"
  SET "isLooking" = NOT "isLooking"
  WHERE id = ${me}
  RETURNING "isLooking"
`;

if (!result) return null;
return { isLooking: result.isLooking };
```
Single round-trip, no race condition between read and write.

---

### 4. `matches.ts` — Unbounded candidate `findMany`

**Location:** `lib/actions/matches.ts:64`
**Severity:** High — fetches every `isLooking` user into memory; will degrade at scale.

**Problem:**
```ts
const candidates = await db.user.findMany({
  where: {
    isLooking: true,
    onboardingCompleted: true,
    id: { notIn: [viewerId, ...partnerIds] },
  },
  include: { skills: { include: { skill: true } }, goals: true, badges: { include: { badge: true } } },
});
```
No `take` limit. `computeMatchScore` runs in-process on the full result set.

**Fix:**
```ts
const candidates = await db.user.findMany({
  where: {
    isLooking: true,
    onboardingCompleted: true,
    id: { notIn: [viewerId, ...partnerIds] },
  },
  include: { skills: { include: { skill: true } }, goals: true, badges: { include: { badge: true } } },
  take: 100,
});
```
100 is a reasonable upper bound for in-process scoring. If the pool grows larger, scoring should move to a background job or be approximated in SQL.

---

### 5. `partnerships.ts` — Extra `findUnique` for actor name

**Location:** `lib/actions/partnerships.ts:127` (`endPartnership`), `lib/actions/partnerships.ts:301` (`declineRequest`)
**Severity:** Medium — one wasted read per mutation that Auth.js already covers.

**Problem (`endPartnership`):**
```ts
const actor = await db.user.findUnique({
  where: { id: userId },
  select: { name: true },
});
await createNotification(otherUserId, 'PARTNERSHIP_ENDED', `${actor?.name ?? 'Someone'} ended ...`);
```

**Problem (`declineRequest`):**
```ts
const decliner = await db.user.findUnique({
  where: { id: userId },
  select: { name: true },
});
await createNotification(request.senderId, 'REQUEST_DECLINED', `${decliner?.name ?? 'Someone'} declined ...`);
```

The session object already carries `session.user.name` (populated by Auth.js session callback). Both functions already call `await auth()` at the top.

**Fix for both:**
```ts
const session = await auth();
// session.user.name is available — drop the findUnique
await createNotification(
  otherUserId,
  'PARTNERSHIP_ENDED',
  `${session.user.name ?? 'Someone'} ended your partnership`,
  partnershipId,
);
```

---

### 6. `partner-request.ts` — `include` instead of `select` for viewer in `getIncomingRequests`

**Location:** `lib/actions/partner-request.ts:185`
**Severity:** Medium — over-fetches all user columns when only 4 fields are needed.

**Problem:**
```ts
db.user.findUnique({
  where: { id: viewerId },
  include: { skills: true, goals: true },
})
```
`include` on the top-level user returns all columns (`bio`, `xp`, `streak`, `image`, etc.) even though only `skills`, `goals`, `timezone`, and `experience` are consumed by `computeMatchScore`.

**Fix:**
```ts
db.user.findUnique({
  where: { id: viewerId },
  select: {
    skills: true,
    goals: true,
    timezone: true,
    experience: true,
  },
})
```

---

### 7. `matches.ts` — Duplicated active-relationship filter

**Location:** `lib/actions/matches.ts:9–21`
**Severity:** Low — code duplication, not a performance issue.

**Problem:**
`matches.ts` defines a local `activeRelationFilter()` that is identical to `activePartnershipFilter()` already exported from `lib/partnerships.ts`.

**Fix:** Remove the local function and import the shared one:
```ts
import { activePartnershipFilter } from '@/lib/partnerships';
```
Then update the two usages in `getMatches`:
```ts
partnerships1: { where: activePartnershipFilter(), select: { user2Id: true } },
partnerships2: { where: activePartnershipFilter(), select: { user1Id: true } },
```
> Note: verify the filter signature matches — `activePartnershipFilter` in `lib/partnerships.ts` takes a `userId` argument for the `OR` clause, while the local one in `matches.ts` does not (the `OR` is applied at the include level by Prisma). Adjust accordingly.

---

### 8. `partner-request.ts` — `syncIsLooking` overhead in accept/end flows

**Location:** `lib/actions/partner-request.ts:103`, `lib/actions/partnerships.ts:138`
**Severity:** Low — 6 queries (2×findUnique + 2×count + 2×update) when the counts are already known.

**Problem:**
`syncIsLooking` fetches the current active partnership count to decide the new `isLooking` value. In flows where the count was just computed (e.g. inside `acceptRequest`), calling `syncIsLooking` re-fetches what is already known.

**Fix:**
`acceptRequest` in `partnerships.ts` already does this correctly — it inlines the `user.update` with the known `senderCount`/`receiverCount` rather than calling `syncIsLooking`. Apply the same pattern to other call sites where counts are available, or accept the overhead for the `autoMatched` path in `createPartnerRequest` where counts are not readily available.

---

## Implementation Order

| Priority | File | Change |
|---|---|---|
| 1 | `sessions.ts` | Parallelize partnership + user fetch |
| 2 | `profile.ts` | Replace goals loop with `createMany` |
| 3 | `dashboard.ts` | Atomic boolean toggle via `$queryRaw` |
| 4 | `matches.ts` | Add `take: 100` to candidate query |
| 5 | `partnerships.ts` | Use `session.user.name` in `endPartnership` + `declineRequest` |
| 6 | `partner-request.ts` | Switch viewer fetch to `select` in `getIncomingRequests` |
| 7 | `matches.ts` | Remove duplicated filter, import from `lib/partnerships.ts` |

Items 1–4 have the largest effect on p99 latency. Items 5–7 are cleanup with minor measurable benefit.
