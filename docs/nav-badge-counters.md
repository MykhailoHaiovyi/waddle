# Nav Badge Counters

## Goal

Show a live numeric badge on two nav items:

| Nav item | Badge data source | Meaning |
|---|---|---|
| **Find Match** (`id: 'discover'`) | `useRequestCount()` → `requestCountQueryKey` | Incoming partner requests waiting for a decision |
| **Sessions** (`id: 'sessions'`) | `usePendingConfirmations()` → `pendingConfirmationsKey` | Sessions waiting for confirmation |

Both Sidebar (desktop) and BottomNav (mobile) must show the badge.
Cache is already kept fresh by the notification-driven invalidation added in `lib/notification-query-map.ts` (`REQUEST_SENT` → `requestCountQueryKey`, `SESSION_LOGGED` / `SESSION_CONFIRMATION_REQUEST` → `pendingConfirmationsKey`).

---

## What is NOT changing

- `components/layout/nav-items.ts` — stays pure config, no runtime data.
- `hooks/use-requests.ts`, `hooks/use-sessions.ts` — no changes; reuse existing exports.
- `hooks/use-notifications.ts` and the invalidation layer — already handles cache busting.

---

## Files to create

### 1. `hooks/use-nav-badges.ts` (new)

Single hook called by both nav components. Returns a `Record<string, number>` keyed by nav item `id`. Components look up by `id` — unknown ids return `0` via the fallback.

```ts
'use client';

import { useRequestCount } from '@/hooks/use-requests';
import { usePendingConfirmations } from '@/hooks/use-sessions';

export function useNavBadges(): Record<string, number> {
  const { data: requestCount = 0 } = useRequestCount();
  const { data: pending = [] } = usePendingConfirmations();

  return {
    discover: requestCount,
    sessions: pending.length,
  };
}
```

> `useRequestCount` already returns a number. `usePendingConfirmations` returns an array — `.length` is the count.

---

## Files to modify

### 2. `components/layout/sidebar.tsx`

- Import `useNavBadges`.
- Inside the `navItems.map`, look up `badges[id]`.
- Render a small pill after the label when count > 0.
- Cap display at `9+` for counts ≥ 10.

Pill markup (inside the existing `<Link>` flex row, after `{label}`):

```tsx
{count > 0 && (
  <span className="ml-auto text-[0.625rem] font-bold leading-none bg-coral text-white rounded-full min-w-[1.125rem] h-[1.125rem] flex items-center justify-center px-1">
    {count > 9 ? '9+' : count}
  </span>
)}
```

The existing `flex items-center gap-3` on the link already gives us a row; `ml-auto` pushes the badge to the right edge.

### 3. `components/layout/bottom-nav.tsx`

- Import `useNavBadges`.
- Inside the `tabs.map`, look up `badges[id]`.
- Wrap `<Icon>` in a `relative` container and overlay a small dot-badge at top-right.

Badge overlay markup (replaces bare `<Icon …/>`):

```tsx
<span className="relative">
  <Icon className="w-5 h-5" />
  {count > 0 && (
    <span className="absolute -top-1 -right-1.5 text-[0.5rem] font-bold leading-none bg-coral text-white rounded-full min-w-[0.875rem] h-[0.875rem] flex items-center justify-center px-0.5">
      {count > 9 ? '9+' : count}
    </span>
  )}
</span>
```

---

## Visual summary

```
Sidebar (desktop)                 BottomNav (mobile)
┌──────────────────────┐          ┌──────┐
│ 🔍  Find Match   [3] │          │ 🔍⁽³⁾│
│ 📅  Sessions    [1]  │          │ 📅⁽¹⁾│
└──────────────────────┘          └──────┘
```

Coral (`#d94e48`) matches the existing notification dot on the bell icon, keeping the alert language consistent.

---

## Verification

1. Seed or simulate an incoming partner request → badge `1` appears on Find Match in both nav types.
2. Badge disappears after accepting/declining the request (cache invalidated via `REQUEST_ACCEPTED` / `REQUEST_DECLINED`).
3. Log a session → badge appears on Sessions.
4. Confirm or reject session → badge clears.
5. Count ≥ 10 → displays `9+`.
6. `pnpm lint:fix` — no Biome errors.
7. `npx tsc --project tsconfig.json --noEmit` — no type errors.
