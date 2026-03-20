# Match Score Materialization

## Problem

`computeMatchScore()` runs in application code — scores are **viewer-relative** (same candidate scores differently for different viewers). Currently `getMatches()` fetches all eligible users, scores them in memory, then slices. This won't scale.

## Solution

Precompute and persist `(viewerId, candidateId, score)` pairs in a `MatchScore` table. Use a `MatchScoreJob` table as a dirty flag to trigger lazy recalculation.

---

## Schema

```prisma
model MatchScore {
  viewerId    String
  candidateId String
  score       Int
  updatedAt   DateTime @updatedAt

  viewer    User @relation("ViewerScores",    fields: [viewerId],    references: [id], onDelete: Cascade)
  candidate User @relation("CandidateScores", fields: [candidateId], references: [id], onDelete: Cascade)

  @@id([viewerId, candidateId])
  @@index([viewerId, score(sort: Desc)])
}

model MatchScoreJob {
  userId    String   @id  // one pending job per user max
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

Add to `User`:
```prisma
matchScoresAsViewer    MatchScore[]  @relation("ViewerScores")
matchScoresAsCandidate MatchScore[]  @relation("CandidateScores")
matchScoreJob          MatchScoreJob?
```

---

## How it works

### Write path — profile update

```
User saves profile
        │
        ▼
  Save to User table
        │
        ▼
  INSERT MatchScoreJob { userId }
  (skip if row already exists — @id guarantees one job per user)
        │
        ▼
  Return 200  ← fast, no scoring work done here
```

### Read path — user opens /matches

```
User opens /matches
        │
        ▼
  Does MatchScoreJob exist for this user?
        │
        ├── YES ──► Run recalculateScoresForUser(userId)
        │                │
        │                ▼
        │           Upsert into MatchScore table
        │                │
        │                ▼
        │           Delete MatchScoreJob row
        │                │
        │                ▼
        └── NO ───► Query MatchScore
                    WHERE viewerId = userId
                    ORDER BY score DESC
                    LIMIT n
                        │
                        ▼
                   Return sorted matches
```

Recalculation is **lazy** — runs once when the user who updated their profile actually needs fresh results. If a user updates their profile 10 times before opening `/matches`, it's still one job row, one recalculation.

---

## Recalculation logic

```ts
// lib/actions/match-scores.ts

export async function recalculateScoresForUser(userId: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { skills: true, goals: true },
  });
  if (!user || !user.onboardingCompleted) return;

  // Only score against active candidates (looking + active in last 30 days)
  const candidates = await db.user.findMany({
    where: {
      isLooking: true,
      onboardingCompleted: true,
      id: { not: userId },
      lastActiveAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    },
    include: { skills: true, goals: true },
  });

  const scores = candidates.flatMap((c) => [
    // This user as viewer
    {
      viewerId: userId,
      candidateId: c.id,
      score: computeMatchScore(
        { skills: user.skills, goals: user.goals, timezone: user.timezone ?? 'UTC', experience: user.experience },
        { skills: c.skills, goals: c.goals, timezone: c.timezone ?? 'UTC', experience: c.experience },
      ),
    },
    // This user as candidate in others' results
    {
      viewerId: c.id,
      candidateId: userId,
      score: computeMatchScore(
        { skills: c.skills, goals: c.goals, timezone: c.timezone ?? 'UTC', experience: c.experience },
        { skills: user.skills, goals: user.goals, timezone: user.timezone ?? 'UTC', experience: user.experience },
      ),
    },
  ]);

  await db.$transaction([
    db.matchScore.createMany({ data: scores, skipDuplicates: false }), // use upsert via raw SQL if needed
    db.matchScoreJob.delete({ where: { userId } }),
  ]);
}
```

---

## Updated getMatches

`getMatches` accepts a `processJob` flag. The dashboard passes `false` to always return cached scores and avoid recalculation latency on initial load. The `/matches` page passes `true` (default) to ensure fresh results.

```ts
export async function getMatchesForUser(
  viewerId: string,
  limit = 100,
  processJob = true,
): Promise<Match[]> {
  // Process pending job only on /matches, not on dashboard
  if (processJob) {
    const job = await db.matchScoreJob.findUnique({ where: { userId: viewerId } });
    if (job) await recalculateScoresForUser(viewerId);
  }

  // ... existing partner/request exclusion logic ...

  const rows = await db.matchScore.findMany({
    where: {
      viewerId,
      candidateId: { notIn: [...partnerIds] },
      candidate: { isLooking: true, onboardingCompleted: true },
    },
    orderBy: { score: 'desc' },
    take: limit,
    include: {
      candidate: {
        include: {
          skills: { include: { skill: true } },
          goals: true,
          badges: { include: { badge: true } },
        },
      },
    },
  });

  return rows.map((r) => ({
    ...r.candidate,
    matchScore: r.score,
    requestStatus: requestStatusMap.get(r.candidateId) ?? null,
  }));
}
```

---

## Recalculation triggers

| Event | Action |
|---|---|
| User updates skills / goals / timezone / experience | `INSERT MatchScoreJob { userId }` |
| User completes onboarding | `INSERT MatchScoreJob { userId }` |
| User sets `isLooking = false` | Delete all `MatchScore` rows where `candidateId = userId` |
| User sets `isLooking = true` | `INSERT MatchScoreJob { userId }` |
| User deleted | Cascade deletes handle cleanup |

---

## Staleness tradeoffs

| Scenario | Result |
|---|---|
| User A updates profile, opens /matches | Fresh scores (job processed on read) |
| User A updates profile, User B opens /matches | User B sees stale score for A until B updates their own profile |
| Timezone DST shift | Scores drift slightly ~2x/year — acceptable |

The second case is the main tradeoff: scores as a **candidate** in other users' results stay stale until those viewers open `/matches` and have their own job processed. For an accountability partner app this is acceptable.

---

## Migration plan

1. Add `MatchScore` + `MatchScoreJob` models to `schema.prisma`
2. Run `pnpm db:migrate`
3. Implement `recalculateScoresForUser()` in `lib/actions/match-scores.ts`
4. Backfill: insert a `MatchScoreJob` for every existing user — scores will be computed lazily on first `/matches` visit
5. Wire `INSERT MatchScoreJob` into profile update API routes
6. Update `getMatchesForUser()` to check for job + query `MatchScore`

---

## Scale characteristics

| Metric | Current | After |
|---|---|---|
| DB rows read per `getMatches(2)` | All eligible users | 2 rows |
| Recompute cost | Per request | Once per profile change, on next `/matches` visit |
| Infra required | None | None (no cron, no queue) |
| Works on Vercel Hobby | Yes | Yes |

---

## Future optimization: non-blocking recalculation

At larger scale (1000+ active users), blocking the `/matches` response while recalculating could add 1-2s of latency. The fix is to return stale scores immediately and refresh in the background:

```
User opens /matches
  → query MatchScore instantly → return cached scores to client
  → if MatchScoreJob exists → waitUntil(recalculateScoresForUser(userId))
                                runs after response is sent
  → TanStack Query refetches on next focus/mount → picks up fresh scores
```

Implementation:
- API route uses `waitUntil()` (Vercel's streaming primitive) to defer recalculation
- Client-side `useMatches()` hook sets a short `staleTime` so TanStack Query refetches shortly after
- User sees results instantly; scores silently update in the background

This is only worth implementing once recalculation latency becomes noticeable in practice.
