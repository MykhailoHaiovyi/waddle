# Technical Specification — Achievements Button & Comparison Modal

## Overview

An icon button on partner cards, discover cards, and request cards that opens a modal showing the target user's achievement list. A "Compare achievements" toggle reveals the current user's list side-by-side (desktop) or in a tab (mobile).

---

## Acceptance Criteria (from feature doc)

1. Button uses `Trophy` icon from Lucide.
2. Click opens a shadcn `Dialog` with all badges in a **scrollable list** (not grid), grouped by category. Earned badges show the earned date; unearned show "Locked".
3. Below the list: a shadcn `Checkbox` labelled "Compare achievements".
4. When checked, a right panel appears (desktop) or a tab switch occurs (mobile) showing the **current user's** badges in the same list format.

### Layout — desktop (compare mode)

```
|------------------------------------------|
|  Target user's list  |  Your list        |
|  (scrollable)        |  (scrollable)     |
|                      |  compare panel    |
|  [x] Compare achiev. |                   |
|------------------------------------------|
```

### Layout — mobile (compare mode)

```
|----------------------|
|  [Target] [You]      |  ← tab strip
|----------------------|
|  active tab list     |
|  (scrollable)        |
|                      |
|----------------------|
```

---

## New Files

```
lib/actions/user-achievements.ts          # Server action — fetch any user's badges
hooks/use-user-achievements.ts            # TanStack Query hook + prefetch config
components/achievements/
  user-badge-list.tsx                     # Grouped scrollable list of BadgeItem rows
  achievements-modal.tsx                  # Dialog shell + compare logic + mobile tabs
  achievements-button.tsx                 # Trophy icon button with hover prefetch
```

---

## Data Layer

### Server Action — `getUserAchievements`

Follows the exact same pattern as `lib/actions/achievements.ts`: `'use server'`,
auth check via `auth()`, direct Prisma query, returns typed data or `null`.

```ts
// lib/actions/user-achievements.ts
'use server';

import { auth } from '@/lib/auth';
import { BADGES } from '@/lib/constants';
import { db } from '@/lib/db';
import type { BadgeWithEarned } from '@/types';

export async function getUserAchievements(
  targetUserId: string,
): Promise<BadgeWithEarned[] | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const earned = await db.userBadge.findMany({
    where: { userId: targetUserId },
    select: {
      earnedAt: true,
      badge: { select: { slug: true } },
    },
  });

  const earnedMap = new Map(
    earned.map((ub) => [ub.badge.slug, ub.earnedAt.toISOString()]),
  );

  return BADGES.map((b) => ({
    ...b,
    earnedAt: earnedMap.get(b.slug) ?? null,
  }));
}
```

> Note: `BADGES` is the catalog imported from `@/lib/constants` — same import used
> by `getAchievementsPageData`. `BadgeWithEarned` already has `category` on it
> (from the catalog merge), so no schema changes are needed.

---

### Hook — `useUserAchievements`

Mirrors the structure of `hooks/use-achievements.ts`: exports a named query key
and a `prefetchConfig` object that can be spread into `useNavPrefetch` or
`queryClient.prefetchQuery` directly.

```ts
// hooks/use-user-achievements.ts
'use client';

import { useQuery } from '@tanstack/react-query';

import { getUserAchievements } from '@/lib/actions/user-achievements';
import type { BadgeWithEarned } from '@/types';

const STALE_TIME = 5 * 60 * 1000;

export const userAchievementsKey = (userId: string) =>
  ['user-achievements', userId] as const;

export function userAchievementsPrefetchConfig(userId: string) {
  return {
    queryKey: userAchievementsKey(userId),
    queryFn: () => getUserAchievements(userId),
    staleTime: STALE_TIME,
  } as const;
}

export function useUserAchievements(userId: string) {
  return useQuery<BadgeWithEarned[] | null>({
    queryKey: userAchievementsKey(userId),
    queryFn: () => getUserAchievements(userId),
    staleTime: STALE_TIME,
  });
}
```

> The current user's badges come from the existing `useAchievements()` hook
> (`hooks/use-achievements.ts`) — no new server action needed for the compare panel.

---

## Components

### `UserBadgeList`

Scrollable list grouped by category. Reuses `BadgeItem` unchanged — it already
handles earned/locked states, emoji, date formatting, and teal styling.

```tsx
// components/achievements/user-badge-list.tsx
'use client';

import { BadgeItem } from '@/components/achievements/badge-item';
import type { BadgeWithEarned } from '@/types';

type Props = { badges: BadgeWithEarned[] };

export function UserBadgeList({ badges }: Props) {
  const groups = badges.reduce<Record<string, BadgeWithEarned[]>>((acc, b) => {
    (acc[b.category] ??= []).push(b);
    return acc;
  }, {});

  return (
    <div className="flex flex-col gap-4">
      {Object.entries(groups).map(([category, items]) => (
        <section key={category}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
            {category}
          </h3>

          <div className="flex flex-col gap-2">
            {items.map((badge) => (
              <BadgeItem key={badge.slug} badge={badge} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
```

> `BadgeItem` (`components/achievements/badge-item.tsx`) is **unchanged**.

---

### `AchievementsModal`

shadcn `Dialog`. On desktop: two-column layout when compare is enabled. On
mobile: a two-tab strip that switches between target user and current user lists.
The compare panel (desktop) and the "You" tab (mobile) are only rendered when
the checkbox is checked — matching the AC requirement that the sidebar appears
on toggle.

```tsx
// components/achievements/achievements-modal.tsx
'use client';

import { useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useAchievements } from '@/hooks/use-achievements';
import { useUserAchievements } from '@/hooks/use-user-achievements';
import { cn } from '@/lib/utils';

import { UserBadgeList } from '@/components/achievements/user-badge-list';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetUserId: string;
  targetUserName: string;
};

export function AchievementsModal({
  open,
  onOpenChange,
  targetUserId,
  targetUserName,
}: Props) {
  const [compare, setCompare] = useState(false);
  // mobile tab: 'target' | 'mine' — only relevant when compare is on
  const [activeTab, setActiveTab] = useState<'target' | 'mine'>('target');

  const { data: targetBadges, isLoading: loadingTarget } =
    useUserAchievements(targetUserId);
  const { data: myData, isLoading: loadingMine } = useAchievements();

  const handleCompareChange = (checked: boolean) => {
    setCompare(checked);
    // Reset to target tab when toggling off
    if (!checked) setActiveTab('target');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/*
        Mobile:  full-width bottom sheet feel — max-h-[90vh], rounded-t corners
        Desktop: centred modal, side-by-side columns, max-w-3xl
      */}
      <DialogContent
        className={cn(
          'flex flex-col gap-0 p-0',
          'max-h-[90vh] w-full',
          'sm:max-w-lg',
          compare && 'sm:max-w-3xl',
        )}
      >
        <DialogHeader className="shrink-0 border-b border-border px-6 py-4">
          <DialogTitle>{targetUserName}&apos;s Achievements</DialogTitle>
        </DialogHeader>

        {/* Mobile tab strip — only visible when compare is on */}
        {compare && (
          <div className="flex shrink-0 border-b border-border sm:hidden">
            <button
              type="button"
              onClick={() => setActiveTab('target')}
              className={cn(
                'flex-1 py-2.5 text-sm font-medium transition-colors',
                activeTab === 'target'
                  ? 'border-b-2 border-teal text-teal'
                  : 'text-text-muted',
              )}
            >
              {targetUserName}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('mine')}
              className={cn(
                'flex-1 py-2.5 text-sm font-medium transition-colors',
                activeTab === 'mine'
                  ? 'border-b-2 border-teal text-teal'
                  : 'text-text-muted',
              )}
            >
              You
            </button>
          </div>
        )}

        {/* Body — scrollable area(s) */}
        <div className="flex min-h-0 flex-1">
          {/* Left column / mobile active pane — target user */}
          <div
            className={cn(
              'flex flex-col overflow-hidden',
              // Mobile: hide inactive tab content
              compare && activeTab === 'mine' ? 'hidden sm:flex' : 'flex',
              // Desktop: border between columns when comparing
              compare ? 'flex-1 sm:border-r sm:border-border' : 'w-full',
            )}
          >
            <div className="flex-1 overflow-y-auto p-6">
              {loadingTarget ? (
                <p className="text-sm text-text-muted">Loading…</p>
              ) : (
                <UserBadgeList badges={targetBadges ?? []} />
              )}
            </div>

            {/* Compare checkbox — anchored at bottom of left column */}
            <div className="shrink-0 border-t border-border px-6 py-4">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="compare-achievements"
                  checked={compare}
                  onCheckedChange={(v) => handleCompareChange(Boolean(v))}
                />
                <Label
                  htmlFor="compare-achievements"
                  className="cursor-pointer text-sm"
                >
                  Compare achievements
                </Label>
              </div>
            </div>
          </div>

          {/* Right column — current user (desktop only; mobile uses tab) */}
          {compare && (
            <div
              className={cn(
                'flex flex-col overflow-hidden',
                // Mobile: show as full-width when "You" tab is active
                activeTab === 'mine' ? 'flex flex-1 sm:flex' : 'hidden sm:flex',
                'sm:w-72 sm:shrink-0',
              )}
            >
              <div className="hidden shrink-0 border-b border-border px-6 py-3 sm:block">
                <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Your achievements
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {loadingMine ? (
                  <p className="text-sm text-text-muted">Loading…</p>
                ) : (
                  <UserBadgeList badges={myData?.badges ?? []} />
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

---

### `AchievementsButton`

Icon button with hover prefetch. Uses `useQueryClient` directly (same logic as
`useNavPrefetch` internally) because the query key is dynamic per user — it
can't be registered in the static `route-queries.ts` map.

```tsx
// components/achievements/achievements-button.tsx
'use client';

import { useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { Trophy } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  userAchievementsPrefetchConfig,
} from '@/hooks/use-user-achievements';

import { AchievementsModal } from '@/components/achievements/achievements-modal';

const HOVER_DEBOUNCE_MS = 80;

type Props = {
  targetUserId: string;
  targetUserName: string;
};

export function AchievementsButton({ targetUserId, targetUserName }: Props) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const timerRef = { current: undefined as ReturnType<typeof setTimeout> | undefined };

  const config = userAchievementsPrefetchConfig(targetUserId);

  const doPrefetch = () => {
    const state = queryClient.getQueryState(config.queryKey);
    if (state?.fetchStatus === 'fetching') return;

    const age = state ? Date.now() - state.dataUpdatedAt : Infinity;
    if (age <= config.staleTime) return;

    void queryClient.prefetchQuery(config);
  };

  const handlePointerEnter = () => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(doPrefetch, HOVER_DEBOUNCE_MS);
  };

  const handlePointerLeave = () => {
    clearTimeout(timerRef.current);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="size-8 text-text-muted hover:text-teal"
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerDown={doPrefetch}
        onClick={() => setOpen(true)}
        aria-label={`View ${targetUserName}'s achievements`}
      >
        <Trophy className="size-4" />
      </Button>

      <AchievementsModal
        open={open}
        onOpenChange={setOpen}
        targetUserId={targetUserId}
        targetUserName={targetUserName}
      />
    </>
  );
}
```

> `onPointerDown` triggers an immediate prefetch (before `onClick` fires) so
> data is already in-flight by the time the modal opens — matching the pattern
> used by `useNavPrefetch` in the sidebar and bottom nav.

---

## Integration Points

### 1. Partner Card — `components/partners/partner-card.tsx`

```tsx
import { AchievementsButton } from '@/components/achievements/achievements-button';

// In the card header, alongside match score:
<AchievementsButton
  targetUserId={card.partner.id}
  targetUserName={card.partner.name}
/>
```

### 2. Discover Card — `components/matches/match-card.tsx`

```tsx
import { AchievementsButton } from '@/components/achievements/achievements-button';

// In the footer action row, alongside Connect / Skip:
<AchievementsButton
  targetUserId={match.id}
  targetUserName={match.name}
/>
```

### 3. Incoming Requests Card — `components/matches/incoming-requests.tsx`

```tsx
import { AchievementsButton } from '@/components/achievements/achievements-button';

// Near match score in the request card header:
<AchievementsButton
  targetUserId={request.sender.id}
  targetUserName={request.sender.name ?? 'User'}
/>
```

---

## Types

No new types needed. The feature reuses:

| Type | Source | Used for |
|---|---|---|
| `BadgeWithEarned` | `types/index.ts` | server action return, hook, `UserBadgeList` props |
| `AchievementsPageData` | `types/index.ts` | `useAchievements()` for compare panel (`data.badges`) |

---

## Shadcn Components Required

```bash
npx shadcn@latest add checkbox
npx shadcn@latest add label
```

`Dialog` and `Button` are assumed already installed.

---

## Query Keys

| Key | Scope | staleTime |
|---|---|---|
| `['user-achievements', userId]` | Per target user | 5 min |
| `['achievements']` | Current user (existing) | 5 min |

No cache invalidation required — this modal is read-only.

---

## Mobile Behaviour Summary

| State | Mobile | Desktop |
|---|---|---|
| Compare **off** | Single full-width list, checkbox below | Single column |
| Compare **on** | Two-tab strip (target / you), tab content swaps | Two-column layout, compare panel slides in on the right |

The modal width expands from `sm:max-w-lg` → `sm:max-w-3xl` when compare is
enabled so both columns have room. On mobile the Dialog always fills the width
and uses `max-h-[90vh]`.

---

## File Checklist

- [ ] `lib/actions/user-achievements.ts` — new server action
- [ ] `hooks/use-user-achievements.ts` — new hook + prefetch config
- [ ] `components/achievements/user-badge-list.tsx` — new component
- [ ] `components/achievements/achievements-modal.tsx` — new component
- [ ] `components/achievements/achievements-button.tsx` — new component with prefetch
- [ ] `components/partners/partner-card.tsx` — integrate `AchievementsButton`
- [ ] `components/matches/match-card.tsx` — integrate `AchievementsButton`
- [ ] `components/matches/incoming-requests.tsx` — integrate `AchievementsButton`
