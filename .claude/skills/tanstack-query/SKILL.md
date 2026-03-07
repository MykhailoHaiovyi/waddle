# TanStack Query — Rules & Patterns

## When to use client-side caching

Add TanStack Query to a route when:
- Users navigate to it frequently (tab switches, back/forward)
- Data changes via a mutation the user triggers (form save, button click)
- Multiple components need the same data (e.g. sidebar + form)

Don't add it to routes with no client-side update scenario or no repeat visits.

## Pattern: client-side cache, no server prefetch

1. **Page component** — thin wrapper, renders `<SomePageClient />`
2. **Client component** — calls `useSomeQuery()`, shows skeleton when `isLoading`, renders content when data arrives
3. **No `loading.tsx`** — delete it. `loading.tsx` is a server-level Suspense boundary that fires on every navigation, defeating the cache. Move the skeleton into the client component instead.
4. **No `revalidatePath`** — remove it from server actions. Client cache invalidation (`invalidateQueries`) handles refreshes. Prisma queries aren't cached by Next.js anyway.

## Hooks

- One hook per data domain: `useProfile()`, `useMatches()`, `useRequests()`
- Export `queryKey` alongside the hook so any component can invalidate
- `queryFn` calls a server action directly (no API route needed)

## Server actions for queries

- Must have `'use server'` directive
- Read the user ID from `auth()` inside the action — never accept it as a parameter
- Return `null` or `[]` if unauthenticated (not an error)

## staleTime

| Data type | staleTime | Why |
|---|---|---|
| User's own data (profile) | 2 min | Changes only via own form |
| Computed/slow-changing (matches) | 5 min | Expensive query, candidates change slowly |
| External events (requests, notifications) | 30 s | Can arrive anytime |

## Cache invalidation

- After a mutation, invalidate all related query keys
- Cross-domain invalidation is normal (accepting a request invalidates both `['requests']` and `['matches']`)
- Invalidate in the component that triggers the mutation, not in the server action
- Use `useInvalidate()` from `@/hooks/use-invalidate` — never call `queryClient.invalidateQueries` directly

```ts
const invalidate = useInvalidate();

// fire-and-forget (no await needed)
invalidate.partners();
invalidate.sessions();
invalidate.dashboard();

// or await if you need to block on completion
await invalidate.partners();
```

Available methods: `dashboard`, `sessions`, `matches`, `requests`, `partners`, `profile`.

## QueryProvider

- Lives in `components/providers/query-provider.tsx`
- Wraps the app shell in `app/(app)/layout.tsx`
- One `QueryClient` per browser tab (via `useState`)
- Layout stays a server component; `QueryProvider` is the client boundary
