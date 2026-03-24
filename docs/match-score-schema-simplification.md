# MatchScore Schema Simplification

## Problem

`MatchScore` currently stores two rows per pair — one in each direction:

```
(userA, userB, 62)
(userB, userA, 62)
```

Since we switched to `min(fwd, rev)` scoring, both rows always hold the same value. The score is a property of the **pair**, not of a direction. The current schema:

- Has misleading `viewerId`/`candidateId` naming that implies asymmetry
- Duplicates every score row
- Enforces the "both rows must match" invariant only in code — any new write path that doesn't follow the convention silently reintroduces asymmetric scores

## Proposed Change

Replace the two-row-per-pair model with a single row per pair.

### Schema diff

```prisma
// Before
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

// After
model MatchScore {
  user1Id   String
  user2Id   String
  score     Int
  updatedAt DateTime @updatedAt

  user1 User @relation("MatchScoresAsUser1", fields: [user1Id], references: [id], onDelete: Cascade)
  user2 User @relation("MatchScoresAsUser2", fields: [user2Id], references: [id], onDelete: Cascade)

  @@id([user1Id, user2Id])
  // Enforce ordering so there is always exactly one row per pair (user1Id < user2Id)
  @@index([user1Id, score(sort: Desc)])
  @@index([user2Id, score(sort: Desc)])
}
```

Ordering invariant: always insert with `user1Id < user2Id` (lexicographic). Reads query both columns.

### Write path — `recalculateScoresForUser` (`lib/actions/match-scores.ts`)

```ts
const [u1, u2] = [userId, c.id].sort();
await tx.matchScore.upsert({
  where: { user1Id_user2Id: { user1Id: u1, user2Id: u2 } },
  create: { user1Id: u1, user2Id: u2, score },
  update: { score },
});
// Single upsert replaces the two upserts
```

### Read path — wherever matches are queried

Queries currently filter on `viewerId`. After the change, filter on `OR: [{ user1Id: userId }, { user2Id: userId }]` and join the other user accordingly.

### User model relations

```prisma
// Before
matchScoresAsViewer    MatchScore[] @relation("ViewerScores")
matchScoresAsCandidate MatchScore[] @relation("CandidateScores")

// After
matchScoresAsUser1 MatchScore[] @relation("MatchScoresAsUser1")
matchScoresAsUser2 MatchScore[] @relation("MatchScoresAsUser2")
```

## Migration

The migration is destructive — all existing `MatchScore` rows are dropped and the table is recreated. This is safe because scores are fully derived from user data and can be recalculated at any time.

After deploying the migration, run:

```bash
pnpm db:seed:prod  # re-enqueues MatchScoreJob for all onboarded users
```

Then drain the job queue to repopulate scores.

## Files to change

| File | Change |
|---|---|
| `prisma/schema.prisma` | Rename columns, update relations, add second index |
| `prisma/migrations/` | New migration dropping and recreating `MatchScore` |
| `lib/actions/match-scores.ts` | Replace two upserts with one; sort user IDs before write |
| `lib/actions/matches/` or wherever scores are read | Update filter to `OR: [user1Id, user2Id]` |
| `types/index.ts` | Update `MatchScore` type if defined there |
