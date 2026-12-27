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

- One folder per domain in `hooks/<domain>/`: `useProfile()`, `useMatches()`, `useRequests()`
- Export `queryKey` alongside the hook so any component can invalidate
- `queryFn` calls a server action directly (no API route needed)

## Server actions for queries

- Must have `'use server'` directive
- Read the user ID from `auth()` inside the action — never accept it as a parameter
- Return `null` or `[]` if unauthenticated (not an error)
- Live in `lib/actions/<domain>/queries.ts`; mutations return `Result<T>`, so check `result.ok` before invalidating

## staleTime

| Data type | staleTime | Why |
|---|---|---|
| Default (`QueryProvider`) | 2 min | Profile, dashboard, active partners |
| Computed/slow-changing (matches, achievements, linked accounts) | 5 min | Changes slowly |
| External events (requests, sessions list) | 30 s | Partner can change them anytime |

## Cache invalidation

- After a mutation, invalidate all related query keys
- Cross-domain invalidation is normal (accepting a request invalidates both `['requests']` and `['matches']`)
- Invalidate in the mutation hook's `onSuccess` (`hooks/<domain>/use-*.ts`), not in the server action
- Use `useInvalidate()` from `@/hooks/shared/use-invalidate` — never call `queryClient.invalidateQueries` directly

```ts
const invalidate = useInvalidate();

// fire-and-forget (no await needed)
invalidate.partners();
invalidate.sessions();
invalidate.dashboard();

// or await if you need to block on completion
await invalidate.partners();
```

Available methods: `achievements`, `dashboard`, `sessions`, `matches`, `requests`, `partners`, `profile`, `linkedAccounts`.

## QueryProvider

- Lives in `components/providers/query-provider.tsx`
- Wraps the app shell in `app/(app)/layout.tsx`
- One `QueryClient` per browser tab (via `useState`)
- Layout stays a server component; `QueryProvider` is the client boundary
- Default `staleTime` is 2 min

## Prefetching

`hooks/ui/use-nav-prefetch.ts` prefetches nav destinations into the cache. Pages are thin wrappers (e.g. `app/(app)/dashboard/page.tsx` renders `<DashboardClient />`) with no server prefetch.

## Example

```tsx
// hooks/profile/use-profile.ts
export const profileQueryKey = ['profile'] as const;
export function useProfile() {
  return useQuery({ queryKey: profileQueryKey, queryFn: getProfile });
}

// client component
const { data, isLoading } = useProfile();
if (isLoading) return <ProfileSkeleton />; // skeleton lives here, not in loading.tsx

// mutation
const invalidate = useInvalidate();
const result = await updateProfile(values);
if (result.ok) invalidate.profile();
```
