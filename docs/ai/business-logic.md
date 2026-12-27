# business-logic.md — Waddle

Domain logic: schema, enums, XP and streaks, badges, partnerships, matching. Source of truth: `prisma/schema.prisma`, `lib/sessions.ts`, `lib/achievements.ts`, `lib/matching.ts`.

---

## Models

| Model | Key fields | Notes |
| ----- | ---------- | ----- |
| `User` | `githubId?`, `googleId?`, `name?`, `email?`, `image?`, `experience`, `timezone?`, `bio?`, `contactInfo?` | Profile |
| | `xp`, `level`, `streak`, `longestStreak`, `lastActiveAt?` | Gamification |
| | `maxPartners` (default 2), `isLooking`, `onboardingCompleted`, `emailNotifications` | Matching / app state |
| `Account`, `Session`, `VerificationToken` | — | Auth.js tables. `Session` is **not** a pair session |
| `Skill` / `UserSkill` | `name` unique / composite PK `userId_skillId` | Skill names come from `TECH_SKILLS` |
| `UserGoal` | composite PK `userId_goal` | |
| `PartnerRequest` | `senderId`, `receiverId`, `status`, `score` | `@@unique([senderId, receiverId])` |
| `Partnership` | `user1Id`, `user2Id`, `status`, `requestId?`, `startedAt`, `endedAt?` | `@@unique([user1Id, user2Id])` |
| `PairSession` | `partnershipId`, `loggedById`, `type`, `durationMins`, `xpEarned`, `status`, `confirmedAt?`, `rating?` | |
| `Badge` / `UserBadge` | `slug` unique, `category` / composite PK `userId_badgeId` | |
| `MatchScore` | composite PK `user1Id_user2Id`, `score` | One row per pair; ids sorted |
| `MatchScoreJob` | `userId` (PK) | Pending recalculation marker |
| `PendingEmailLink` | `userId`, `email`, `token`, `expiresAt` | Linking an email to an account |
| `Notification` | `userId`, `type`, `message`, `read`, `relatedId?` | |
| `PushSubscription` | `endpoint` unique, `p256dh`, `auth` | Web Push |

Composite-PK models (`UserSkill`, `UserGoal`, `UserBadge`, `MatchScore`) have **no `id`**: query them by the composite key.

## Enums (Prisma)

```
ExperienceLevel   JUNIOR | MID | SENIOR
GoalType          LEARNING_TOGETHER | ACCOUNTABILITY | PAIR_PROGRAMMING | CODE_REVIEWS
SessionType       CHECKIN | CODE_REVIEW | LEARNING | PAIR_PROGRAMMING
RequestStatus     PENDING | ACCEPTED | DECLINED | EXPIRED
SessionStatus     PENDING | CONFIRMED | REJECTED
PartnershipStatus ACTIVE | ENDED | EXPIRED
NotificationType  REQUEST_SENT | REQUEST_ACCEPTED | REQUEST_DECLINED | PARTNERSHIP_ENDED |
                  SESSION_LOGGED | SESSION_CONFIRMATION_REQUEST | SESSION_CONFIRMED |
                  SESSION_REJECTED | BADGE_EARNED | STREAK_NUDGE
```

## Constants (`lib/constants/`, import from `@/lib/constants`)

`TECH_SKILLS` / `TECH_SKILLS_BY_CATEGORY`, `GOAL_TYPES`, `EXPERIENCE_LEVELS`, `SESSION_TYPES`, `SESSION_DURATIONS` (15/30/45/60/90), `BADGES`, `XP_VALUES`, `XP_PER_MINUTE`, `XP_PER_LEVEL`, `xpToLevel`, `xpToProgress`, timezones.

## Sessions, XP and streaks

- `logSession` creates a `PairSession` with `status: 'PENDING'`; the partner confirms or rejects it (`confirmSession` / `rejectSession` in `lib/actions/sessions/`).
- XP and streaks are awarded **on confirmation**, to both users, inside one `db.$transaction`, guarded by `where: { id, status: 'PENDING' }`.
- XP (`calculateXpEarned`): `round(XP_VALUES[type] + sqrt(durationMins) × XP_PER_MINUTE[type])`.
  `XP_VALUES`: CHECKIN 20, CODE_REVIEW 30, LEARNING 40, PAIR_PROGRAMMING 50. `XP_PER_MINUTE`: 1, but 1.5 for PAIR_PROGRAMMING.
- Level: `xpToLevel(xp) = floor(xp / 1000) + 1`.
- Streak (`calculateStreak`), compared by day in the user's timezone: same day → unchanged; previous day → +1; otherwise → 1.

## Badges

Catalogue in `BADGES` (`lib/constants/achievements.ts`), grouped into Partnerships · Sessions · Streaks · Level · Profile. `computeNewBadgeSlugs()` (`lib/achievements.ts`) is pure: it returns the slugs to award from a context (session counts, types, streak, level...). `awardBadgesForUser` in `lib/actions/achievements/` writes them.

## Partnerships

- Accepting a request fails if either user already has `maxPartners` active partnerships, and sets `isLooking` false when the limit is reached.
- `activePartnershipFilter(userId)` (`lib/partnerships.ts`) matches `ACTIVE` partnerships where the user is `user1` or `user2`, excluding stale ones (started ≥ 7 days ago with no session in 7 days).

## Matching

`computeMatchScore(viewer, candidate)` in `lib/matching.ts` returns 0–100:

| Signal | Max | Formula |
| ------ | --- | ------- |
| Skill overlap | 35 | `min(log(shared + 1) / log(6), 1) × 35` |
| Goal overlap | 25 | `min(shared / viewer.goals.length, 1) × 25` |
| Timezone | 25 | `max(0, round(25 − (diffHours / 12) × 25))`, IANA zones via luxon |
| Experience | 15 | same → 15 · one level apart → 7 |

Scores are stored in `MatchScore`: `recalculateScoresForUser` (`lib/actions/match-scores.ts`) scores the user against looking, onboarded users active in the last 30 days, stores `min(forward, reverse)`, then clears the user's `MatchScoreJob`. `enqueueMatchScoreJob` marks a user for recalculation. Match lists read from `MatchScore`; always server-side.
