Build the Dashboard page for Waddle — a developer accountability partner app.
Stack: Next.js App Router + Prisma + Luxon + TanStack Query (client-side cache).

Follow the project's TanStack Query rules:
- Page component is a thin server wrapper — no data fetching, no loading.tsx
- All data fetching in client components via query hooks
- No revalidatePath in server actions — use invalidateQueries instead
- QueryProvider already wraps the app shell in app/(app)/layout.tsx

## Schema context (do not modify)

model User {
  xp, level, streak, lastActiveAt, isLooking, timezone,
  partnerships1 @relation("User1"),
  partnerships2 @relation("User2"),
  pairSessions (via PairSession.loggedById)
}

model PairSession {
  id, partnershipId, loggedById, type (SessionType),
  durationMins, description, xpEarned, createdAt
}

model Partnership { id, user1Id, user2Id, endedAt }

NOTE: "Session" = Auth.js model. Always use PairSession for pair sessions.


## 1. Server Actions  (app/actions/dashboard.ts)

All actions use 'use server'. Read user ID from auth() — never accept as param.
Return null/empty if unauthenticated.

─────────────────────────────────────────────
getDashboardStats()
─────────────────────────────────────────────
Fetch in parallel with Promise.all:

  const [user, sessionCount, partnerCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: me },
      select: { xp, level, streak, lastActiveAt, isLooking, timezone }
    }),
    prisma.pairSession.count({ where: { loggedById: me } }),
    prisma.partnership.count({
      where: { OR: [{ user1Id: me }, { user2Id: me }], endedAt: null }
    })
  ])

Streak calendar — which of the last 7 days had at least one session:

  const tz = user.timezone ?? 'UTC'
  const since = DateTime.now().setZone(tz)
    .startOf('day').minus({ days: 6 }).toJSDate()

  const recentSessions = await prisma.pairSession.findMany({
    where: { loggedById: me, createdAt: { gte: since } },
    select: { createdAt: true }
  })

  const activeDays = new Set(
    recentSessions.map(s =>
      DateTime.fromJSDate(s.createdAt).setZone(tz).toISODate()
    )
  )

  // Build array of last 7 days: { date: ISODate, label: 'M'/'T'/etc, active: bool }
  const calendar = Array.from({ length: 7 }, (_, i) => {
    const day = DateTime.now().setZone(tz).startOf('day').minus({ days: 6 - i })
    return {
      date: day.toISODate(),
      label: day.toFormat('ccccc'),   // 'M', 'T', 'W' etc (Luxon narrow weekday)
      isToday: i === 6,
      active: activeDays.has(day.toISODate())
    }
  })

Return: {
  xp: number
  level: number
  streak: number
  isLooking: boolean
  xpToNextLevel: 1000 - (xp % 1000)
  totalSessions: number         // sessionCount
  activePartners: number        // partnerCount
  calendar: CalendarDay[]
}

─────────────────────────────────────────────
getRecentSessions()
─────────────────────────────────────────────
Fetch last 3 PairSessions for the current user.
Reuse the existing getSessions(limit, offset) action from app/actions/sessions.ts
with limit=3, offset=0. Do not duplicate the query logic here — just re-export
or call it directly.

─────────────────────────────────────────────
getSuggestedMatches()
─────────────────────────────────────────────
Fetch 2 suggested matches for the preview widget.
Reuse the existing find-match query logic from app/actions/matches.ts
with limit=2. Do not duplicate — call or re-export it.

─────────────────────────────────────────────
toggleLooking()
─────────────────────────────────────────────
  await prisma.user.update({
    where: { id: me },
    data: { isLooking: !user.isLooking }
  })
  return { isLooking: !user.isLooking }

No revalidatePath — client handles cache invalidation.


## 2. Query Hooks  (hooks/use-dashboard.ts)

─────────────────────────────────────────────
useDashboardStats()
─────────────────────────────────────────────
export const dashboardStatsKey = ['dashboardStats']

export function useDashboardStats() {
  return useQuery({
    queryKey: dashboardStatsKey,
    queryFn: getDashboardStats,
    staleTime: 2 * 60 * 1000,   // 2 min — user's own data
  })
}

─────────────────────────────────────────────
useRecentSessions() — in hooks/use-sessions.ts (alongside existing sessions hook)
─────────────────────────────────────────────
export const recentSessionsKey = ['sessions', 'recent']

export function useRecentSessions() {
  return useQuery({
    queryKey: recentSessionsKey,
    queryFn: () => getRecentSessions(),
    staleTime: 2 * 60 * 1000,
  })
}

─────────────────────────────────────────────
useSuggestedMatches() — in hooks/use-matches.ts (alongside existing matches hook)
─────────────────────────────────────────────
export const suggestedMatchesKey = ['matches', 'suggested']

export function useSuggestedMatches() {
  return useQuery({
    queryKey: suggestedMatchesKey,
    queryFn: getSuggestedMatches,
    staleTime: 5 * 60 * 1000,   // 5 min — slow-changing
  })
}


## 3. Components

─────────────────────────────────────────────
app/(app)/dashboard/page.tsx  (server component — thin wrapper only)
─────────────────────────────────────────────
No data fetching. Just renders <DashboardClient />.
No loading.tsx — skeleton lives inside DashboardClient.

─────────────────────────────────────────────
components/dashboard/dashboard-client.tsx  (client component)
─────────────────────────────────────────────
Calls all three hooks. Renders the full dashboard layout.
While any query isLoading, render <DashboardSkeleton />.
Once data arrives, render the real layout — no layout shift.

Layout (desktop: two columns, mobile: single column):

Left column:
  <StatusBanner />        — isLooking toggle
  <StatsRow />            — 3 stat cards
  <StreakWidget />        — calendar + XP bar

Right column:
  <ActivityFeed />        — last 3 sessions
  <SuggestedMatches />    — 2 match preview cards

─────────────────────────────────────────────
StatusBanner
─────────────────────────────────────────────
Props: { isLooking: boolean }

Shows "Actively looking" (with pulse dot) or "Not looking".
Toggle switch calls toggleLooking() server action, then:
  queryClient.invalidateQueries({ queryKey: dashboardStatsKey })
Optimistically update with useMutation's onMutate for instant UI feedback.

─────────────────────────────────────────────
StatsRow
─────────────────────────────────────────────
Props: { streak, totalSessions, activePartners }

Three cards:
- Streak 🔥 — streak count, "Best: {longestStreak}" subtext
- Sessions — totalSessions count, "X this week" subtext
  (compute weekly count from recentSessions or add to getDashboardStats)
- Partners — activePartners count, "/ {maxPartners} max" subtext

─────────────────────────────────────────────
StreakWidget
─────────────────────────────────────────────
Props: { calendar: CalendarDay[], xp: number, level: number, xpToNextLevel: number }

Top section — 7 day calendar:
  For each day: small square, filled accent if active, muted if not,
  accent + bold if isToday. Day label (M/T/W…) below each square.

Bottom section — XP progress bar:
  Label row: "XP Progress" (left) + "{xp} / {xp + xpToNextLevel} XP" (right)
  Bar: filled = (xp % 1000) / 1000 * 100%
  Level badge right-aligned: "LVL {level}"

─────────────────────────────────────────────
ActivityFeed
─────────────────────────────────────────────
Props: { sessions: SessionRow[] }

Header: "Recent Activity"

Empty state: "No sessions yet — log your first one."

Each row:
- Timeline dot (filled accent if done)
- Session title: "{type formatted}" with {partnerName}
  e.g. "Code review with Dmytro S."
- Description snippet if present (1 line, truncated)
- Relative time + duration:
  DateTime.fromISO(session.createdAt).toRelative() + " · {durationMins} min"
  (Luxon — use user's timezone if available)

"See all" link → /sessions

─────────────────────────────────────────────
SuggestedMatches
─────────────────────────────────────────────
Props: { matches: MatchPreview[] }

Header: "Suggested Matches" (left) + "See all →" link to /find-match (right)

Empty state (no matches): "No suggestions right now — update your profile
to improve matching." Link to /profile.

Two compact match cards, each showing:
- Avatar initials, name, meta (city · timezone · level)
- Match score %
- Top 3 skill tags
- "Connect" button (primary) + "View profile" (outline)

"Connect" calls the existing sendRequest() action, then:
  queryClient.invalidateQueries({ queryKey: suggestedMatchesKey })


## 4. Cache invalidation map

When logSession() succeeds (in sessions page):
  invalidate: dashboardStatsKey, recentSessionsKey

When toggleLooking() succeeds:
  invalidate: dashboardStatsKey

When sendRequest() or acceptRequest() succeeds (in find-match page):
  invalidate: suggestedMatchesKey, dashboardStatsKey (activePartners count changes)

When endPartnership() succeeds (in partners page):
  invalidate: dashboardStatsKey (activePartners count changes)


## 5. Types  (types/dashboard.ts)

export type CalendarDay = {
  date:   string    // ISO date 'YYYY-MM-DD'
  label:  string    // 'M' | 'T' | 'W' | 'T' | 'F' | 'S' | 'S'
  isToday: boolean
  active: boolean
}

export type DashboardStats = {
  xp:            number
  level:         number
  streak:        number
  isLooking:     boolean
  xpToNextLevel: number
  totalSessions: number
  activePartners: number
  calendar:      CalendarDay[]
}


## Notes
- DashboardSkeleton should match the real layout exactly (same grid, same
  card sizes) so there's no layout shift when data loads
- Luxon's toRelative() can return null on invalid dates — fallback to
  DateTime.fromISO(s.createdAt).toFormat('MMM d')
- The streak calendar uses the user's timezone for date bucketing — without
  this a user in UTC+2 logging at 11pm appears to log on the wrong day
- Do not add a loading.tsx to app/(app)/dashboard/ — it fires on every
  navigation and defeats the TanStack Query cache entirely