# `isLooking` Toggle — Bug Report

## Overview

There are two UI surfaces that let a user change their `isLooking` state:

| Surface | Action | Code path |
|---|---|---|
| Dashboard status banner | Toggle switch | `toggleLooking()` — `lib/actions/dashboard.ts` |
| Account preferences / profile form | Switch inside profile save | `updateProfile()` — `lib/actions/profile/mutations.ts` |

Additionally, `isLooking` is flipped automatically (without user intent) by:

- `syncIsLooking()` — called when a partnership is created, ended, or a partner is removed
- `acceptRequest()` — sets `isLooking` directly based on slot count after accepting a request

---

## Bug 1 — Partners show 0 match score after toggling OFF via status banner

**Where:** Dashboard → status banner switch turned off → Partner page

**Root cause:** `toggleLooking()` when turning OFF runs:

```ts
await db.matchScore.deleteMany({
  where: { OR: [{ user1Id: me }, { user2Id: me }] },
});
```

This deletes **all** `matchScore` rows for the user, including the scores for their current active partners.

`getMyPartners()` (`lib/actions/partnerships/queries.ts:55`) then queries for those scores and falls back to `?? 0` when none are found:

```ts
const matchScore = scoreMap.get(`${u1}:${u2}`) ?? 0;
```

Partners are then sorted by `matchScore` descending — they all sort equally at 0 and the meaningful ordering is lost.

**Note:** Toggling OFF via the profile form (`updateProfile`) does **not** delete match scores, so this bug is specific to the dashboard toggle path.

---

## Bug 2 — No suggested matches visible immediately after turning ON

**Where:** Dashboard → status banner switch turned on → suggested matches section stays empty

**Root cause:** Two compounding issues:

1. `toggleLooking()` ON only enqueues a job record — it does not recalculate scores synchronously:

   ```ts
   if (newIsLooking) {
     await enqueueMatchScoreJob(me); // just writes a DB row
   }
   ```

2. `useSuggestedMatches()` (`hooks/use-matches.ts:43`) calls `getMatches` with `processJob = false`:

   ```ts
   queryFn: () => getMatches(2, 0, DEFAULT_FILTERS, false),
   //                                                 ^^^^^ skips job processing
   ```

   So when the mutation's `onSettled` invalidates `suggestedMatchesKey`, the refetch never processes the pending job and returns an empty list.

The match score job is only processed when the user navigates to the full Matches page (which calls `getMatches` with `processJob = true`).

The same deferred-job pattern exists in `updateProfile()` — setting `isLooking: true` via the profile form has the same empty-matches symptom.

---

## Bug 3 — Inconsistent match score handling between the two toggle paths

`toggleLooking()` (status banner) and `updateProfile()` (profile form) both write `isLooking` to the DB, but handle match scores differently:

| Path | `isLooking → false` | `isLooking → true` |
|---|---|---|
| `toggleLooking` | Deletes all match scores | Enqueues job |
| `updateProfile` | Does nothing to match scores | Enqueues job |

A user who turns off via the profile form keeps their match scores intact; one who turns off via the banner loses them. There is no documented reason for this difference.

---

## Bug 4 — `syncIsLooking` and `acceptRequest` flip `isLooking` without touching match scores

`syncIsLooking()` is called whenever a partnership is created or ended. It can flip a user from `isLooking: false` → `true` (when a slot opens up) without enqueuing a match score job. The user will then be `isLooking: true` but have no `matchScore` rows, making them invisible to all other users' match lists until they manually trigger a recalculation.

`acceptRequest()` similarly sets `isLooking` directly based on slot count without any match score side-effect.

---

## Summary of affected states

| Trigger | Match scores after | Visible to others? | Own matches populated? |
|---|---|---|---|
| Banner toggle OFF | All deleted (incl. partners) | No | — |
| Banner toggle ON | Job enqueued (lazy) | Only after matches page visit | No (until job runs) |
| Profile save `isLooking: false` | Unchanged | Yes (stale scores remain) | — |
| Profile save `isLooking: true` | Job enqueued (lazy) | Only after matches page visit | No (until job runs) |
| Partnership accepted / `syncIsLooking` flips ON | No scores created | No | No |
| Partnership ended / `syncIsLooking` flips ON | No scores created | No | No |

---

## Proposed fixes

### Fix 1 — Preserve partner match scores on toggle OFF

In `toggleLooking()`, fetch active partner IDs before deleting and exclude their score pairs:

```ts
// Only delete scores for non-partners
const activePartnerships = await db.partnership.findMany({
  where: activePartnershipFilter(me),
  select: { user1Id: true, user2Id: true },
});
const partnerIds = activePartnerships.map((p) =>
  p.user1Id === me ? p.user2Id : p.user1Id,
);

if (partnerIds.length > 0) {
  await db.matchScore.deleteMany({
    where: {
      OR: [
        { user1Id: me, user2Id: { notIn: partnerIds } },
        { user2Id: me, user1Id: { notIn: partnerIds } },
      ],
    },
  });
} else {
  await db.matchScore.deleteMany({
    where: { OR: [{ user1Id: me }, { user2Id: me }] },
  });
}
```

### Fix 2 — Recalculate scores synchronously on toggle ON

Replace the `enqueueMatchScoreJob` call in `toggleLooking()` with a direct `recalculateScoresForUser()` call so scores exist before the client refetches:

```ts
if (newIsLooking) {
  await recalculateScoresForUser(me);
}
```

The same change should be applied in `updateProfile()` when `isLooking` transitions from `false` → `true`.

### Fix 3 — Align the two toggle paths

Both `toggleLooking` and `updateProfile` should follow the same score management rules so there is no inconsistency between surfaces.

### Fix 4 — Enqueue a match score job from `syncIsLooking`

When `syncIsLooking` transitions a user to `isLooking: true`, enqueue a match score job so they become visible to others:

```ts
if (count < user.maxPartners) {
  await db.user.update({ where: { id: userId }, data: { isLooking: true } });
  await enqueueMatchScoreJob(userId);
} else {
  await db.user.update({ where: { id: userId }, data: { isLooking: false } });
}
```
