# Achievements Implementation Plan

_Written: 2026-03-09_

See [`docs/achievements.md`](./achievements.md) for full technical context.

---

## Prerequisites / Constraints

- No schema changes needed — `Badge` and `UserBadge` models already exist
- No new packages needed — no Prisma migrations needed
- Follow project conventions: kebab-case files, `PascalCase` components, no `style={{}}`, Tailwind only, Biome linting, `@/*` alias

---

## ⚠️ Notification System Status

The `Notification` DB model already exists and already has `"BADGE"` as a planned type. However the **entire notification UI is currently a stub**:

| File | Status |
|---|---|
| `components/layout/notification-panel.tsx` | Empty (1 line) |
| `hooks/use-notifications.ts` | Empty (0 bytes) |
| `app/api/notifications/route.ts` | Does not exist |
| Topbar bell + red dot | Hardcoded static HTML, no real data |

**Consequence for this implementation:** Badge awards will write `Notification` rows to the DB immediately (that is correct and cheap to do now), but users won't see them in the UI until the notification system is built. The notification panel is a prerequisite for the full badge-unlock experience.

The notification system is tracked as a **separate implementation block** below (Steps 12–15). It can be built in parallel with the achievements UI or immediately after.

---

## Implementation Order

The steps below are ordered to minimize risk — foundational pure logic first, then integration, then UI.

---

### Step 1 — Badge-award engine (`lib/achievements.ts`)

**New file.**

Create a pure, DB-free module that calculates which badges a user has newly unlocked. Keeping it pure makes it easy to test and reuse.

**Exports:**

```ts
export type AchievementContext = {
  // Session-level data (available right after logSession)
  totalSessions: number;           // count of all sessions by this user
  sessionsByType: Record<SessionType, number>; // per-type counts
  newStreak: number;               // streak after this session
  newLevel: number;                // level after this session
  firstSessionCreatedAt: Date | null;    // earliest session date for this user
  firstPartnershipStartedAt: Date | null; // earliest partnership start date

  // Partnership-level data (available after acceptRequest)
  activePartnershipCount: number;

  // Profile-level data (available after updateProfile)
  hasCompleteBio: boolean;         // bio, timezone, contactInfo non-empty
  skillCount: number;
  goalCount: number;

  // Already-earned slugs (to skip re-awarding)
  earnedSlugs: Set<string>;
};

// Returns slugs of badges the user should NOW be awarded,
// excluding anything already in earnedSlugs.
export function computeNewBadgeSlugs(
  context: AchievementContext,
  checkList: string[], // which badges to evaluate (pass subset per call site)
): string[]
```

**Badge checks implemented inside this file (one function per category):**
- Session count checks: `first-session`, `connected`, `dedicated`, `centurion`
- Session type checks: `reviewer`, `teacher`, `pair-pro`
- Streak checks: `on-fire`, `committed`, `unstoppable`
- Level checks: `level-5`, `level-10`, `level-20`
- Partnership checks: `first-match`, `duo`
- Timing checks: `fast-start` (session within 24h of first partnership)
- Profile checks: `complete-profile`

---

### Step 2 — Award helper (`lib/actions/achievements.ts`)

**New file.**

Server action file containing two exports:

**`awardBadgesForUser(userId, slugsToCheck, context)`** — internal helper (called by other actions):
1. Load all Badge rows for the given slugs (batch `findMany` by slug)
2. Load existing `UserBadge` slugs for the user (to know what's already earned)
3. Call `computeNewBadgeSlugs(context, slugsToCheck)` to get the list to award
4. `createMany` new `UserBadge` rows (catch unique-constraint errors silently)
5. `createMany` `Notification` rows of type `BADGE` for each new badge
6. Return newly awarded slugs

**`getAchievementsPageData()`** — called by the achievements page:
1. Auth check
2. Single Prisma query with `include` to load: user stats, all UserBadges (with Badge), all Partnerships
3. For each ACTIVE partnership, compute days alive → lazily award `long-haul` / `veteran` if due
4. Compute `early-bird` eligibility (count users created before this user)
5. Return `AchievementsPageData` (all badges from `BADGES` constant merged with earned status)

---

### Step 3 — Types (`types/achievements.ts`)

**New file.** Add types referenced in docs/achievements.md:

```ts
export type BadgeWithEarned = {
  slug: string;
  name: string;
  description: string;
  emoji: string;
  earnedAt: string | null;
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

Re-export from `types/index.ts`.

---

### Step 4 — Integrate into `logSession` (`lib/actions/sessions.ts`)

**Modify existing file.** After the transaction that creates the `PairSession` and updates the user, call `awardBadgesForUser` with all session-related + streak + level slugs.

Data needed (already computed or easily added to the transaction result):
- `totalSessions` → add `pairSession.count` query inside the transaction
- `sessionsByType` → add grouped count query
- `newStreak` → already computed by `computeSessionGamification`
- `newLevel` → already computed
- `firstSessionCreatedAt` → query `min(createdAt)` on user's sessions (or use the just-created session if `totalSessions === 1`)
- `firstPartnershipStartedAt` → query `min(startedAt)` on user's partnerships

Slugs to check: `first-session`, `fast-start`, `connected`, `dedicated`, `centurion`, `reviewer`, `teacher`, `pair-pro`, `on-fire`, `committed`, `unstoppable`, `level-5`, `level-10`, `level-20`

This step is additive — `logSession` return type is unchanged, badge awards are a side-effect.

---

### Step 5 — Integrate into `acceptRequest` (`lib/actions/partnerships.ts`)

**Modify existing file.** After the partnership is created (inside or just after the transaction), call `awardBadgesForUser` for both users.

Data needed:
- `activePartnershipCount` for each user → already computed in the transaction (`senderCount`, `receiverCount`)

Slugs to check: `first-match`, `duo`

---

### Step 6 — Integrate into `updateProfile` (`lib/actions/profile.ts`)

**Modify existing file.** After the profile update transaction, call `awardBadgesForUser`.

Data needed (available from `parsed.data`):
- `bio`, `timezone`, `contactInfo` → from `parsed.data`
- `skillCount` → `skills.length`
- `goalCount` → `goals.length`

Slugs to check: `complete-profile`

---

### Step 7 — `badge-item.tsx` component

**New file** at `components/achievements/badge-item.tsx`.

Client component. Renders a single badge card with two visual states:

**Earned:** colored emoji + name + description + "Earned {date}" in `text-text-muted`

**Locked:** grayscale/muted emoji + name + description + "Locked" label

Props:
```ts
type BadgeItemProps = {
  badge: BadgeWithEarned;
};
```

Use design tokens: `bg-card`, `border-border`, `text-foreground`, `text-text-muted`, rounded corners, subtle shadow.

---

### Step 8 — `level-progress.tsx` component

**New file** at `components/achievements/level-progress.tsx`.

Client component. Renders:
- Current level number (large, `text-duck-yellow` or primary color)
- Label "Level {N}"
- XP progress bar: `(xp % 1000) / 1000 * 100%` width
- "{xp % 1000} / 1000 XP" subtext

Props:
```ts
type LevelProgressProps = {
  xp: number;
  level: number;
};
```

---

### Step 9 — `achievements-grid.tsx` component

**New file** at `components/achievements/achievements-grid.tsx`.

Server component. Groups `BadgeWithEarned[]` into categories using slug prefix logic (or a `BADGE_CATEGORIES` constant):

```ts
const BADGE_CATEGORIES = [
  { label: 'Partnerships', slugs: ['first-match', 'duo', 'long-haul', 'veteran'] },
  { label: 'Sessions', slugs: ['first-session', 'fast-start', 'connected', 'dedicated', 'centurion', 'reviewer', 'teacher', 'pair-pro'] },
  { label: 'Streaks', slugs: ['on-fire', 'committed', 'unstoppable'] },
  { label: 'Level', slugs: ['level-5', 'level-10', 'level-20'] },
  { label: 'Profile', slugs: ['complete-profile', 'early-bird'] },
];
```

Renders each category as a section with heading + responsive grid of `BadgeItem` cards.

---

### Step 10 — Achievement stats component

**New file** at `components/achievements/achievements-stats.tsx`.

Server component. Renders a compact stats row:
- Badges earned: `{earnedCount} / {totalBadges}`
- Current streak: `{streak} days 🔥`
- Total sessions: `{totalSessions}`

---

### Step 11 — Achievements page

**Modify** `app/(app)/achievements/page.tsx`.

Server Component. Calls `getAchievementsPageData()` and composes:

```tsx
export default async function AchievementsPage() {
  const data = await getAchievementsPageData();
  if (!data) redirect('/');
  return (
    <div className="flex flex-col gap-6">
      <LevelProgress xp={data.xp} level={data.level} />
      <AchievementsStats ... />
      <AchievementsGrid badges={data.badges} />
    </div>
  );
}
```

---

## Notification System (Steps 12–15)

These steps build out the notification panel so badge (and other) notifications actually appear to the user. They depend on the achievements integration steps being done first (so there are rows to display), but are otherwise self-contained.

---

### Step 12 — Notifications API route (`app/api/notifications/route.ts`)

**New file.**

Two handlers:

**`GET /api/notifications`** — returns the user's unread notifications (most recent first, limit 20):
```ts
// Returns: { notifications: NotificationRow[], unreadCount: number }
```

**`PATCH /api/notifications`** — marks all notifications as read:
```ts
// Body: {} (no payload needed — marks all as read for the session user)
// Returns: { success: true }
```

`NotificationRow` type:
```ts
type NotificationRow = {
  id: string;
  type: string;        // "BADGE" | "NEW_MATCH" | "REQUEST_ACCEPTED" | "STREAK"
  message: string;
  read: boolean;
  createdAt: string;   // ISO string
};
```

Add `NotificationRow` to `types/index.ts`.

---

### Step 13 — Notifications hook (`hooks/use-notifications.ts`)

**New file** (replaces the empty stub).

TanStack Query hook with polling. Badge notifications should feel near-real-time so a short poll interval is appropriate:

```ts
export const notificationsKey = ['notifications'] as const;

export function useNotifications() {
  return useQuery({
    queryKey: notificationsKey,
    queryFn: () => fetch('/api/notifications').then(r => r.json()),
    refetchInterval: 30 * 1000,  // poll every 30s
    staleTime: 15 * 1000,
  });
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => fetch('/api/notifications', { method: 'PATCH' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: notificationsKey }),
  });
}
```

Note: the existing `use-invalidate.ts` hook may already expose a helper for invalidating query keys — check and reuse if so.

---

### Step 14 — Notification panel component (`components/layout/notification-panel.tsx`)

**New file** (replaces the empty stub).

Client component. Renders a dropdown/popover anchored to the bell button in the topbar:

- Empty state: "No notifications yet"
- Per-notification: type icon (🏅 for BADGE, 🤝 for partnerships, 🔥 for streaks), message text, relative time ("2 minutes ago"), read/unread visual distinction
- "Mark all as read" button at the top
- BADGE notifications should visually stand out — slightly highlighted row or badge emoji prefix
- Uses `useNotifications()` and `useMarkAllRead()` hooks

The panel should be a `<dialog>` or absolutely-positioned div anchored to the bell. Use `shadcn/ui` Popover if available (`npx shadcn@latest add popover`), otherwise roll a simple absolute-positioned panel with a backdrop click-to-close.

---

### Step 15 — Wire up bell in Topbar (`components/layout/topbar.tsx`)

**Modify existing file.**

Replace the hardcoded bell button + static red dot with the real `NotificationPanel` component. The topbar is already a client component (`'use client'`), so this is a straightforward swap.

The unread count dot should only show when `unreadCount > 0`.

---

## Updated File Change Summary

### New files
| File | Type |
|---|---|
| `lib/achievements.ts` | Pure badge-check logic |
| `lib/actions/achievements.ts` | Server actions (award + page data) |
| `types/achievements.ts` | Type definitions |
| `components/achievements/badge-item.tsx` | Badge card component |
| `components/achievements/level-progress.tsx` | XP/level progress bar |
| `components/achievements/achievements-grid.tsx` | Category grid layout |
| `components/achievements/achievements-stats.tsx` | Stats summary row |
| `app/api/notifications/route.ts` | Notifications API (GET + PATCH) |

### New files (replaces empty stubs)
| File | Type |
|---|---|
| `hooks/use-notifications.ts` | TanStack Query notifications hook |
| `components/layout/notification-panel.tsx` | Notification dropdown panel |

### Modified files
| File | Change |
|---|---|
| `app/(app)/achievements/page.tsx` | Replace placeholder with real page |
| `lib/actions/sessions.ts` | Add badge award after session logged |
| `lib/actions/partnerships.ts` | Add badge award after request accepted |
| `lib/actions/profile.ts` | Add badge award after profile updated |
| `types/index.ts` | Re-export `types/achievements.ts`, add `NotificationRow` |
| `components/layout/topbar.tsx` | Wire up real `NotificationPanel`, dynamic unread dot |

### Documentation
| File | Change |
|---|---|
| `docs/achievements.md` | New — full technical reference |
| `docs/achievements-implementation-plan.md` | This file |

---

### New files
| File | Type |
|---|---|
| `lib/achievements.ts` | Pure badge-check logic |
| `lib/actions/achievements.ts` | Server actions (award + page data) |
| `types/achievements.ts` | Type definitions |
| `components/achievements/badge-item.tsx` | Badge card component |
| `components/achievements/level-progress.tsx` | XP/level progress bar |
| `components/achievements/achievements-grid.tsx` | Category grid layout |
| `components/achievements/achievements-stats.tsx` | Stats summary row |

## Testing Considerations

- `lib/achievements.ts` is fully pure — unit tests in `lib/__tests__/achievements.test.ts` can validate every badge condition without any DB
- `awardBadgesForUser` should silently swallow Prisma unique-constraint errors (badge already awarded = idempotent)
- `fast-start` edge case: if user has no partnerships yet, `firstPartnershipStartedAt` is null → skip the check

---

## Potential Issues / Watch-Outs

1. **Badge slug lookup by ID**: The `BADGES` constant has slugs but not DB IDs. The award helper must `findMany` badges by slug to get their IDs before creating `UserBadge` rows.

2. **`early-bird` count query**: Requires a `COUNT` against the full `User` table. On production this is fast but should be cached or only run once (the badge, once earned, stays earned).

3. **Transaction scope for badge awards**: Badge awards are NOT inside the main session/partnership transaction — they run after. This means if the award step fails, the session is still created. This is acceptable (badges can be re-checked on next action).

4. **Biome linting**: Run `pnpm lint:fix` after completing the implementation. Import order must follow project conventions (React/Next first, third-party, then internal with `@/` alias).
