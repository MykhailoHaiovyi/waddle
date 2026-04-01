# Bottom Nav: Hide on Scroll Down, Show on Scroll Up

## Goal

Replicate the Twitter/X.com mobile bottom nav behavior: the nav slides out of view when the user scrolls down and slides back in when the user scrolls up or is at the top of the page.

## Behavior Rules

1. **At top of page (scrollY ≈ 0)** → nav is always visible
2. **Scrolling down** → nav slides down (hides below viewport)
3. **Scrolling up** (any amount) → nav slides back up (visible)
4. **Scroll stops** → nav stays in its current state
5. **Small scroll jitter** → ignored (dead zone threshold ~10px to prevent flickering)

## Prerequisite: Fix matches layout scroll container

`app/(app)/matches/layout.tsx` currently uses a fixed-height div with `overflow-y-auto` — this makes the matches page the only page that doesn't scroll via `window`. This breaks any global scroll-based behavior.

**Fix:** Replace the fixed-height container with a normal flow layout and make `MatchesTabBar` sticky:

```tsx
// Before (custom scroll container):
<div className="flex flex-col h-[calc(100svh-54px-16px-96px)] lg:h-[calc(100svh-54px-28px-28px)]">
  <div className="shrink-0"><MatchesTabBar /></div>
  <div className="flex-1 overflow-y-auto min-h-0">{children}</div>
</div>

// After (window scroll, sticky tab bar):
<div className="flex flex-col">
  <div className="sticky top-[54px] z-40 bg-surface"><MatchesTabBar /></div>
  {children}
</div>
```

`top-[54px]` matches the topbar height so the tab bar pins right below it. `bg-surface` prevents content bleeding through. `z-40` keeps it below the topbar (`z-50`) but above content.

### Note: Filters bar below the tab bar

The Discover tab renders a `MatchFiltersBar` (3 select dropdowns: level, timezone, goal) directly below the tab bar inside `DiscoverBrowser` (`components/matches/discover-browser.tsx:91`). This filters bar is **not** sticky — it scrolls with the content, which is the desired behavior. The filters are only useful when the user is at the top of the list; once they start scrolling through results, the filters should scroll away to maximize card visibility on mobile.

If we later decide to make the filters sticky too, the sticky offset would need to account for both the topbar (54px) and the tab bar height.

## Implementation Plan

### New hook: `hooks/use-scroll-direction.ts`

```ts
export function useScrollDirection(threshold = 10): 'up' | 'down' | null
```

- Listens to `window` scroll events (`passive: true`)
- Stores `lastScrollY` in a ref
- On scroll: `delta = currentY - lastScrollY`
- If `|delta| < threshold` → skip
- If `currentY <= 0` → always `'up'`
- If `delta > 0` → `'down'`, else → `'up'`
- Sets state only when direction changes
- Cleans up listener on unmount

**Desktop guard:** The bottom nav is always rendered in the DOM but hidden on desktop via `lg:hidden`. The scroll listener should **not** run on desktop — it's wasted work. The hook uses `matchMedia` with the Tailwind `lg` breakpoint value (1024px):

```ts
const mql = window.matchMedia('(max-width: 1023px)');
```

Note: Tailwind v4 does not expose `--breakpoint-lg` as a CSS variable in this project, so 1024 is hardcoded (Tailwind's default `lg` breakpoint).

- Only attach the scroll listener when the viewport is below `lg`
- Listen for the `change` event on the `MediaQueryList` so it activates/deactivates on resize or tablet rotation
- Return `null` when inactive (desktop), which keeps the nav in its default visible state

### Modify: `components/layout/bottom-nav.tsx`

- Call `useScrollDirection()`
- Add to `<nav>`: `transition-transform duration-300`
- Conditionally add `translate-y-full` (down) or `translate-y-0` (up/null)

### Modify: `app/(app)/matches/layout.tsx`

- Remove fixed-height calc and overflow div
- Make tab bar sticky with `top-[54px] z-40 bg-surface`

## Files Touched

| File | Action |
|---|---|
| `hooks/use-scroll-direction.ts` | **Create** |
| `components/layout/bottom-nav.tsx` | **Edit** — consume hook, add transition |
| `app/(app)/matches/layout.tsx` | **Edit** — remove custom scroll container, sticky tab bar |

## No Changes To

- `app/(app)/layout.tsx`, `globals.css`, `nav-items.ts`, `discover-browser.tsx`, `discover-page-client.tsx`

## Bug Fix: Nav clipped on rounded-screen devices

On devices with rounded displays (most modern iPhones/Android), the leftmost and rightmost tab labels and icons are cut off by the screen edges. The nav already handles the bottom safe area (`pb-[env(safe-area-inset-bottom,0)]`) but is missing horizontal insets.

**Current `<nav>` classes:**

```tsx
<nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border flex z-100 pb-[env(safe-area-inset-bottom,0)]">
```

**Fix:** Add left and right safe area padding:

```tsx
<nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border flex z-100 pb-[env(safe-area-inset-bottom,0)] pl-[env(safe-area-inset-left,0)] pr-[env(safe-area-inset-right,0)]">
```

This uses `env(safe-area-inset-left)` and `env(safe-area-inset-right)` — the same mechanism already used for the bottom inset. On devices without rounded edges these resolve to `0` (no change). On rounded devices they push the tabs inward so nothing gets clipped.

**Requirement:** The page must have `<meta name="viewport" content="viewport-fit=cover">` for `env(safe-area-inset-*)` to return non-zero values. This is now configured in `app/layout.tsx` via `viewportFit: 'cover'` in the Next.js viewport export.

**File:** `components/layout/bottom-nav.tsx` (same file already being edited for the scroll-hide feature).

## Edge Cases

| Case | Handling |
|---|---|
| Page shorter than viewport | Nav stays visible (no scroll events fire) |
| Momentum / elastic scroll (iOS) | `scrollY` can go negative — treat as top-of-page |
| Route change | Scroll resets to 0 → direction resets to `null` → nav visible |
| Keyboard open (mobile) | Viewport resize doesn't trigger scroll — no effect |
| bfcache restore | Scroll position restored by browser → initial direction `null` → nav visible |
