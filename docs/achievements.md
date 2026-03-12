# Achievements System — Technical Documentation

_Written: 2026-03-09_

---

## Overview

Waddle's achievements system awards users `Badge` records for reaching milestones across four activity categories: Partnerships, Sessions, Streaks, and Profile/Level. All badge definitions already exist in the database (seeded via `lib/constants/achievements.ts`) and the `UserBadge` join table records earned badges with timestamps. What is currently missing is:

1. **The badge-award engine** — logic that decides when a badge should be awarded
2. **Award integration points** — hooking the engine into existing server actions
3. **The Achievements page UI** — replacing the placeholder with real components

---

## Existing Badge Catalogue (21 badges)

### Partnerships (4)
| Slug | Name | Trigger |
|---|---|---|
| `first-match` | First Match | First `Partnership` created |
| `duo` | Dynamic Duo | 2 active partnerships simultaneously |
| `long-haul` | Long Haul | Partnership active ≥ 30 days |
| `veteran` | Veteran | Partnership active ≥ 90 days |

### Sessions (8)
| Slug | Name | Trigger |
|---|---|---|
| `first-session` | First Step | 1st `PairSession` logged |
| `fast-start` | Fast Start | Session within 24h of first partnership |
| `connected` | Connected | 10 sessions total |
| `dedicated` | Dedicated | 25 sessions total |
| `centurion` | Centurion | 100 sessions total |
| `reviewer` | Code Reviewer | 10 `CODE_REVIEW` sessions |
| `teacher` | Knowledge Share | 10 `LEARNING` sessions |
| `pair-pro` | Pair Pro | 10 `PAIR_PROGRAMMING` sessions |

### Streaks (3)
| Slug | Name | Trigger |
|---|---|---|
| `on-fire` | On Fire | 7-day session streak |
| `committed` | Committed | 30-day session streak |
| `unstoppable` | Unstoppable | 60-day session streak |

### Level / XP (3)
| Slug | Name | Trigger |
|---|---|---|
| `level-5` | Rising | Reach level 5 |
| `level-10` | Expert | Reach level 10 |
| `level-20` | Legend | Reach level 20 |

### Profile (2)
| Slug | Name | Trigger |
|---|---|---|
| `complete-profile` | All Set | `bio`, `timezone`, `contactInfo`, ≥1 skill, ≥1 goal all set |
| `early-bird` | Early Bird | Among the first 100 users to join (by `createdAt`) |

---

## Data Model (current)

```prisma
model Badge {
  id          String      @id @default(cuid())
  slug        String      @unique
  name        String
  description String
  emoji       String
  users       UserBadge[]
}

model UserBadge {
  userId   String
  badgeId  String
  user     User     @relation(...)
  badge    Badge    @relation(...)
  earnedAt DateTime @default(now())
  @@id([userId, badgeId])
}
```

The composite primary key on `(userId, badgeId)` naturally prevents duplicate awards — attempting to award the same badge twice will throw a unique constraint error, which should be caught and silently ignored.

---

## Award Engine Architecture

### Principle: Eager, Event-Driven Awards

Badges are awarded **at the moment the triggering action occurs**, not lazily on page load. This keeps the achievements page fast (just reads `UserBadge`) and ensures notifications fire immediately.

**Exception:** Time-based partnership badges (`long-haul`, `veteran`) cannot be awarded at partnership creation — they require knowing how long it has been. These are checked **lazily** when the achievements page loads, using the actual `Partnership.startedAt` date.

### Core module: `lib/achievements.ts`

A pure, DB-free module containing:

```ts
// Checks which badge slugs a user has newly unlocked based on their current state.
// Takes aggregated data, returns string[] of slugs to award.
function computeEarnedBadgeSlugs(context: AchievementContext): string[]
```

`AchievementContext` is a plain data object — no DB or auth calls — making it testable and reusable across multiple action files.

### Server action: `lib/actions/achievements.ts`

Handles two concerns:

1. **`getAchievementsPageData()`** — fetches everything needed for the achievements page in a single DB round-trip:
   - All `Badge` records (for the full catalogue)
   - User's `UserBadge` records (to mark earned/locked)
   - User's stats (xp, level, streak, longestStreak, totalSessions)
   - Checks and awards `long-haul` / `veteran` / `early-bird` lazily

2. **`awardBadges(userId, slugsToCheck, context)`** — internal helper used by other actions to:
   - Look up `Badge.id` by slug (batch `findMany`)
   - Filter to slugs that should be awarded given the context
   - Filter out already-earned badges (check `UserBadge`)
   - `createMany` new `UserBadge` rows
   - Create `Notification` rows of type `BADGE` for each new award
   - Return the newly awarded badge slugs

### Integration points

| Event | Server Action | Badges checked |
|---|---|---|
| Session logged | `lib/actions/sessions.ts → logSession()` | `first-session`, `fast-start`, `connected`, `dedicated`, `centurion`, `reviewer`, `teacher`, `pair-pro`, `on-fire`, `committed`, `unstoppable`, `level-5`, `level-10`, `level-20` |
| Partnership created | `lib/actions/partnerships.ts → acceptRequest()` | `first-match`, `duo` |
| Profile updated | `lib/actions/profile.ts → updateProfile()` | `complete-profile` |
| Achievements page loads | `lib/actions/achievements.ts → getAchievementsPageData()` | `long-haul`, `veteran`, `early-bird` (lazy check + award) |

---

## Page Structure: `/achievements`

The page shows a user's full badge catalogue, split by category, with earned/locked visual states. It is a **Server Component** that fetches data directly (no TanStack Query needed since this is not a frequently-updating real-time view).

```
/achievements
├── Level progress bar (current level, XP, next level)
├── Summary stats row (badges earned / total, streak, total sessions)
└── Badge grid by category
    ├── Partnerships (4 badges)
    ├── Sessions (8 badges)
    ├── Streaks (3 badges)
    ├── Level (3 badges)
    └── Profile (2 badges)
```

Each badge card shows: emoji, name, description, and earned date (or locked state).

---

## Component Breakdown

### New / updated components

| File | Type | Description |
|---|---|---|
| `components/achievements/badge-item.tsx` | Client | Badge card — earned vs locked state, emoji, name, description, earned date |
| `components/achievements/level-progress.tsx` | Client | XP/level progress bar with current level indicator |
| `components/achievements/achievements-grid.tsx` | Server | Renders the full grouped badge catalogue |
| `components/achievements/achievements-stats.tsx` | Server | Summary stats row |

### Page

`app/(app)/achievements/page.tsx` becomes a Server Component that calls `getAchievementsPageData()` and composes the components above.

---

## Type Additions

New types needed in `types/achievements.ts` (imported into `types/index.ts`):

```ts
export type BadgeWithEarned = Badge & {
  earnedAt: string | null; // ISO string, null = not yet earned
};

export type AchievementsPageData = {
  badges: BadgeWithEarned[];
  xp: number;
  level: number;
  streak: number;
  longestStreak: number;
  totalSessions: number;
  earnedCount: number;
};
```

---

## Badge-Check Logic Details

### `complete-profile`
A profile is "complete" when all of: `bio`, `timezone`, `contactInfo` are non-null/non-empty, AND the user has at least 1 skill AND at least 1 goal.

### `early-bird`
Awarded if the user's `createdAt` rank among all users is ≤ 100. Checked via a `COUNT` query: `SELECT COUNT(*) FROM User WHERE createdAt < {user.createdAt}`. If count < 100, user qualifies.

### `fast-start`
Awarded if the user's first session was logged within 24h of their first partnership's `startedAt`.

### `duo`
Awarded if at any point the user has ≥ 2 active partnerships simultaneously. Checked after a new partnership is created.

### Time-based partnership badges
`long-haul` and `veteran` are checked by computing `(now - Partnership.startedAt)` in days for each active partnership. If ≥ 30 or ≥ 90, the badge is awarded (if not already). Because this is checked lazily on page load, there may be a short delay between reaching the milestone and seeing the badge notification, but users will see them the next time they visit the page.

---

## Notification Integration

When a badge is newly awarded, a `Notification` row is created:

```ts
{
  userId,
  type: 'BADGE',
  message: `You earned the "${badge.name}" ${badge.emoji} badge!`,
  read: false,
}
```

**Current state:** The `Notification` model exists and `"BADGE"` is a planned type, but the notification UI is entirely stubbed out (`notification-panel.tsx` is empty, `use-notifications.ts` is empty, no API route exists). Badge awards will write rows to the DB immediately, but users will only see them after the notification panel is built (Steps 12–15 in the implementation plan).

Once the notification system is live, badge notifications will appear in the topbar bell dropdown with a 🏅 icon and the badge name + emoji. The bell's unread dot will light up when a new badge is awarded.

---

## What Is Out of Scope

- **Scheduled jobs for `long-haul`/`veteran` notifications**: Proper real-time notification for time-based badges requires a cron job or event scheduler (Inngest, Trigger.dev). This is noted as a TODO in `lib/partnerships.ts` and remains out of scope here. The lazy-check approach covers the display side.
- **Badge revoking**: Badges are never revoked once earned (e.g. `duo` is not removed if a partnership ends).
- **Webhook/push notifications**: Out of scope.
