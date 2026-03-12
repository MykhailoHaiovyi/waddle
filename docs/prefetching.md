# Navigation Prefetch & Query Architecture Migration Guide

## Goal

Improve navigation performance by implementing a structured prefetch architecture using:

* TanStack Query prefetch
* centralized route query definitions
* navigation-based prefetch
* shared query caching

The system must integrate with the existing project structure.

Existing components that MUST be analyzed and reused:

* `nav-items.ts`
* `sidebar.tsx`
* `bottom-nav.tsx`
* `hooks/` (contains TanStack Query hooks)
* `useInvalidate`
* `useNavPrefetch`

The migration must **adapt to the current routes and hooks**, not replace them.

---

# STEP 1 — Analyze Existing Navigation

Find the following files:

* `nav-items.ts`
* `sidebar.tsx`
* `bottom-nav.tsx`

Extract the following information:

1. all navigation routes
2. route identifiers
3. route paths
4. which components render navigation links

Create a list of all navigation routes used in the UI.

Example structure (do NOT assume this format — inspect actual file):

```
nav-items.ts

[
  { id: "dashboard", href: "/dashboard" },
  { id: "achievements", href: "/achievements" },
  { id: "profile", href: "/profile" }
]
```

This list becomes the **source of truth for routes**.

---

# STEP 2 — Inspect TanStack Query Hooks

Go through the entire `hooks/` directory.

For each hook:

1. identify `useQuery` calls
2. extract `queryKey`
3. extract `queryFn`
4. identify which route the hook belongs to

Example:

```
useAchievements()

queryKey: ["achievements"]
queryFn: fetchAchievements
```

Map hooks to routes.

Example mapping:

```
achievements route
  -> useAchievements
  -> queryKey ["achievements"]
```

Build a **route → queries map**.

---

# STEP 3 — Verify Query Keys Consistency

Check that every query hook has a **stable queryKey**.

Rules:

* queryKey must be deterministic
* avoid inline object literals if possible
* use arrays

Good:

```
["achievements"]
["user", userId]
```

Bad:

```
["achievements", { page: 1 }]
```

If needed, refactor hooks so queryKey definitions are reusable.

---

# STEP 4 — Create Route Query Definitions

Create a new folder:

```
routes/
```

Inside it create:

```
route-queries.ts
```

For each route discovered in `nav-items.ts`, define the queries required for that route.

Example:

```
export const routeQueries = {
  achievements: [
    {
      queryKey: ["achievements"],
      queryFn: fetchAchievements,
      staleTime: 60000
    }
  ],

  profile: [
    {
      queryKey: ["user"],
      queryFn: fetchUser,
      staleTime: 60000
    }
  ]
}
```

Important:

* reuse existing query functions from hooks
* do NOT duplicate logic
* do NOT change existing hooks yet

---

# STEP 5 — Review useNavPrefetch Hook

Locate:

```
useNavPrefetch
```

Check if it does the following:

* calls `queryClient.prefetchQuery`
* prevents duplicate requests
* debounces hover events
* handles touch devices

Required behavior:

```
hover -> debounced prefetch
touch -> immediate prefetch
skip if cache already exists
skip if request already fetching
```

If missing:

* add debounce
* add dedupe
* add in-flight check

---

# STEP 6 — Convert Navigation to Route Prefetch

Modify navigation components:

* `sidebar.tsx`
* `bottom-nav.tsx`

For each nav item:

1. identify its route id
2. get its query definitions from `routeQueries`
3. pass them to `useNavPrefetch`

Example:

```
const prefetchProps = useNavPrefetch(routeQueries[item.id])

<Link
  href={item.href}
  {...prefetchProps}
>
```

Ensure hooks are used inside components only.

If necessary create a component:

```
NavItem.tsx
```

---

# STEP 7 — Verify Invalidation System

Inspect:

```
useInvalidate
```

Check if invalidation is tied to route identifiers.

Example:

```
invalidate("achievements")
```

Ensure the following mapping exists:

```
route id -> queryKeys
```

If missing, extend the invalidate system so that route invalidation clears the correct queries.

---

# STEP 8 — Optional: Shared Layout Queries

Identify queries used across many pages:

Examples:

* current user
* permissions
* feature flags
* settings

If such queries exist:

1. move them to root layout prefetch
2. hydrate them on client

Example concept:

```
layout.tsx

queryClient.prefetchQuery(["user"])
queryClient.prefetchQuery(["permissions"])
```

This reduces duplicate requests across routes.

---

# STEP 9 — Testing

Test the following cases:

### Desktop navigation

Hover a nav item:

Expected:

* queryClient.prefetchQuery triggered
* request only fires once

### Mobile navigation

Touch navigation item:

Expected:

* immediate prefetch

### Navigation

Click route:

Expected:

* data already in cache
* no loading skeleton

---

# STEP 10 — Performance Validation

Check network tab.

Expected improvements:

* fewer duplicate queries
* fewer loading states
* faster navigation transitions

---

# Final Result

The navigation system should provide:

* deterministic route queries
* automatic prefetch on navigation intent
* centralized cache invalidation
* minimal duplicate requests
* improved perceived performance

---

End of migration guide.
