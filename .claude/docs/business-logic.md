# business-logic.md — Waddle

Domain logic: database schema, enums, XP system, matching algorithm.

---

## Database schema

### Model relationships

```
User ──< UserSkill >── Skill       (many-to-many tech skills)
User ──< UserGoal                  (many-to-many goals)
User ──< PartnerRequest (sender)
User ──< PartnerRequest (receiver)
User ──< Partnership (as user1)
User ──< Partnership (as user2)
Partnership ──< PairSession
User ──< PairSession (loggedBy)
User ──< Notification
User ──< UserBadge >── Badge

User ──< Session     ← Auth.js database sessions (NOT coding sessions)
User ──< Account     ← Auth.js OAuth accounts
```

> `Session` and `PairSession` are different models. `User.sessions` = Auth.js sessions. `User.pairSessions` = coded pair programming sessions.

### Model reference

| Model           | Key fields                                                                 | Notes                                            |
| --------------- | -------------------------------------------------------------------------- | ------------------------------------------------ |
| `User`          | `id`, `githubId?`, `name?`, `email?`, `image?`, `avatar?`                 | Core profile                                     |
|                 | `experience`, `timezone?`, `bio?`, `city?`, `contactInfo?`                | Matching attributes                              |
|                 | `xp`, `level`, `streak`, `lastActiveAt?`, `isLooking`                     | Gamification + matching status                   |
| `Skill`         | `id`, `name` (unique)                                                      | Closed catalogue — names from `TECH_SKILLS` only |
| `UserSkill`     | `userId`, `skillId` (composite PK)                                         | No separate `id` field                           |
| `UserGoal`      | `userId`, `goal` (composite PK)                                            | No separate `id` field                           |
| `PartnerRequest`| `id`, `senderId`, `receiverId`, `status`                                   | `@@unique([senderId, receiverId])`               |
| `Partnership`   | `id`, `user1Id`, `user2Id`, `startedAt`, `endedAt?`                       | `@@unique([user1Id, user2Id])`                   |
| `PairSession`   | `id`, `partnershipId`, `loggedById`, `type`, `durationMins`, `xpEarned`   | `description?`, `rating?` (1–5)                  |
| `Badge`         | `id`, `slug` (unique), `name`, `description`, `emoji`                     | Static catalogue                                 |
| `UserBadge`     | `userId`, `badgeId` (composite PK), `earnedAt`                            | No separate `id` field                           |
| `Notification`  | `id`, `userId`, `type`, `message`, `read`                                  | `type` is a plain string (see enum below)        |

### Enum values

```ts
// ExperienceLevel
'JUNIOR' | 'MID' | 'SENIOR'

// GoalType
'LEARNING_TOGETHER' | 'ACCOUNTABILITY' | 'PAIR_PROGRAMMING' | 'CODE_REVIEWS'

// SessionType  (used on PairSession)
'CHECKIN' | 'CODE_REVIEW' | 'LEARNING' | 'PAIR_PROGRAMMING'

// RequestStatus
'PENDING' | 'ACCEPTED' | 'DECLINED'

// NotificationType  (plain string on Notification.type — not a Prisma enum)
'NEW_MATCH' | 'REQUEST_ACCEPTED' | 'REQUEST_DECLINED' | 'STREAK' | 'BADGE'
```

### Composite PK gotchas

`UserSkill`, `UserGoal`, and `UserBadge` all use composite primary keys — they have **no `id` field**. Queries and mutations must use the composite key:

```ts
// ✓ correct
await db.userSkill.delete({ where: { userId_skillId: { userId, skillId } } });

// ✗ wrong — there is no id field
await db.userSkill.delete({ where: { id: '...' } });
```

---

## Tech skill catalogue

Defined as a `readonly` constant in `lib/constants.ts`. This is the **closed set** of valid skill names — never insert free-text into the `Skill` table.

```
React · TypeScript · JavaScript · Node.js · Python · Go · Rust · Java · C# · C++
Vue · Angular · Svelte · Next.js · Remix · GraphQL
PostgreSQL · MySQL · MongoDB · Redis
Docker · Kubernetes · AWS · GCP · Azure · Terraform
Swift · Kotlin · Flutter · React Native
```

Goal types (from `GOAL_TYPES` constant):

| Value                | Display label      |
| -------------------- | ------------------ |
| `LEARNING_TOGETHER`  | Learning Together  |
| `ACCOUNTABILITY`     | Accountability     |
| `PAIR_PROGRAMMING`   | Pair Programming   |
| `CODE_REVIEWS`       | Code Reviews       |

---

## XP & gamification system

Defined in `lib/constants.ts`:

```ts
XP_VALUES = {
  CHECKIN: 20,
  CODE_REVIEW: 30,
  LEARNING: 40,
  PAIR_PROGRAMMING: 50,
}

XP_PER_LEVEL = 1000   // flat per level

xpToLevel(xp: number): number   // → level (starts at 1)
xpToProgress(xp: number): number // → 0–1 fraction within current level
```

### Awarding XP after a session log

Always wrap XP award + streak update in a single `$transaction`:

```ts
import { XP_VALUES } from '@/lib/constants';

const xpEarned = XP_VALUES[sessionType];
const now = new Date();

await db.$transaction([
  db.pairSession.create({
    data: { partnershipId, loggedById: userId, type, durationMins, xpEarned, description, rating },
  }),
  db.user.update({
    where: { id: userId },
    data: {
      xp: { increment: xpEarned },
      lastActiveAt: now,
      // Increment streak only if lastActiveAt was yesterday — handle in application logic
    },
  }),
]);
```

### Streak logic

- On each session log, compare `user.lastActiveAt` to today.
- If `lastActiveAt` was yesterday → `streak: { increment: 1 }`
- If `lastActiveAt` was today → no change (already logged today)
- If `lastActiveAt` was before yesterday → `streak: 1` (reset)
- Set `lastActiveAt = now()` in all cases.

### Badge slugs (catalogue)

Badges are seeded into the `Badge` table. Known slugs:
`first-match` · `on-fire` · `connected` · `committed`

Award a badge:
```ts
const badge = await db.badge.findUnique({ where: { slug: 'first-match' } });
if (badge) {
  await db.userBadge.upsert({
    where: { userId_badgeId: { userId, badgeId: badge.id } },
    update: {},
    create: { userId, badgeId: badge.id },
  });
}
```

---

## Matching algorithm

`computeMatchScore(viewer, candidate)` in `lib/matching.ts` returns an integer 0–100.

The function accepts a minimal type — no need to load the full `skill` relation:

```ts
type UserForMatching = {
  skills: UserSkill[];     // { userId, skillId } — skillId compared directly
  goals: UserGoal[];
  timezone: string | null; // expects "UTC+2" / "UTC-5" format
  experience: ExperienceLevel;
};
```

### Scoring breakdown

| Signal            | Max pts | Formula                                       |
| ----------------- | ------- | --------------------------------------------- |
| Skill overlap     | 50      | `(shared / viewer.skills.length) × 50`        |
| Goal overlap      | 25      | `(shared / viewer.goals.length) × 25`         |
| Timezone          | 15      | diff ≤ 1h → 15 · diff ≤ 3h → 8 · else 0      |
| Experience parity | 10      | same → 10 · ±1 level → 5 · else 0            |

`expToNum`: `JUNIOR=0`, `MID=1`, `SENIOR=2`.
Timezone parsed from `"UTC+N"` / `"UTC-N"` string format.

### Usage in a match list query

```ts
import { computeMatchScore } from '@/lib/matching';

// Load viewer — raw UserSkill[], no { include: { skill: true } } needed
const viewer = await db.user.findUniqueOrThrow({
  where: { id: viewerId },
  include: { skills: true, goals: true },
});

const candidates = await db.user.findMany({
  where: { isLooking: true, id: { not: viewerId } },
  include: { skills: true, goals: true },
});

const ranked = candidates
  .map((c) => ({ ...c, matchScore: computeMatchScore(viewer, c) }))
  .sort((a, b) => b.matchScore - a.matchScore);
```

Always run server-side. Return only the fields `MatchCard` needs — do not leak full user rows to the client.
