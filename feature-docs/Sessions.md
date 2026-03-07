Build the Sessions feature for Waddle — a developer accountability partner app.
Stack: Next.js App Router + Prisma ORM + PostgreSQL (Supabase) + Luxon + tzdb.

## Schema context (already exists — do not modify except where noted)

model User {
  id, name, avatar, timezone,   // timezone is IANA zone e.g. 'Europe/Kyiv'
  xp, level, streak, lastActiveAt,
  maxPartners Int @default(2),  // ADD THIS FIELD via migration
  partnerships1 @relation("User1"),
  partnerships2 @relation("User2"),
  pairSessions
}

model Partnership {
  id, user1Id, user2Id, startedAt, endedAt
  // active = endedAt is null
  // @@unique([user1Id, user2Id]) — user1Id is always the lexicographically
  // smaller ID; enforce this ordering when creating partnerships
}

model PairSession {
  id, partnershipId, loggedById,
  type (SessionType enum), durationMins, description, rating (1–5),
  xpEarned, createdAt
}

enum SessionType { CHECKIN | CODE_REVIEW | LEARNING | PAIR_PROGRAMMING }

NOTE: "Session" in the schema is Auth.js's auth session model — never
query or reference it for pair sessions. Always use PairSession.

## 0. Migration

Add maxPartners to User before implementing anything else:
  npx prisma migrate dev --name add_max_partners
Schema addition: maxPartners Int @default(2)


## 1. Server Actions  (app/actions/sessions.ts)

Use the Prisma client (import { prisma } from "@/lib/prisma").
All actions require an authenticated user — get current user with
Auth.js getServerSession(), throw new Error('UNAUTHORIZED') if missing.

─────────────────────────────────────────────
getActivePartners()
─────────────────────────────────────────────
Returns active partners for the current user + the user's maxPartners.

- Find Partnerships where (user1Id = me OR user2Id = me) AND endedAt = null
- Include user1 and user2 on each partnership
- For each, resolve which side is the partner (not me), extract:
  { partnershipId, partnerId, partnerName, partnerAvatar }
- Also fetch user.maxPartners for the current user
- Return: { partners: ActivePartner[], maxPartners: number }

─────────────────────────────────────────────
logSession(data)
─────────────────────────────────────────────
Input: {
  partnershipId: string
  type: SessionType
  durationMins: number   // 15 | 30 | 45 | 60 | 90
  description?: string
  rating?: number        // 1–5
}

Steps:

1. Verify the partnership exists and current user is a member (user1Id or
   user2Id). Throw Error('UNAUTHORIZED') if not.

2. Capacity check — count active partnerships for the user and compare
   against user.maxPartners:
     const activeCount = await prisma.partnership.count({
       where: { OR: [{ user1Id: me }, { user2Id: me }], endedAt: null }
     })
     if (activeCount > user.maxPartners) throw new Error('PARTNER_LIMIT_REACHED')
   (This guards against race conditions if limit was lowered after partnerships
   were already created.)

3. xpEarned = durationMins * 1

4. Streak + XP calculation using Luxon — always compare dates in the user's
   own timezone so a late-night session doesn't roll into the next UTC day:

     import { DateTime } from 'luxon'

     const tz = user.timezone ?? 'UTC'
     const today = DateTime.now().setZone(tz).startOf('day')
     const lastActive = user.lastActiveAt
       ? DateTime.fromJSDate(user.lastActiveAt).setZone(tz).startOf('day')
       : null
     const diffDays = lastActive ? today.diff(lastActive, 'days').days : null

     let newStreak: number
     if (diffDays === 0)       newStreak = user.streak          // already logged today
     else if (diffDays === 1)  newStreak = user.streak + 1      // consecutive day
     else                      newStreak = 1                     // gap or first session

     const newXp    = user.xp + xpEarned
     const newLevel = Math.floor(newXp / 1000) + 1

5. Wrap the insert + update in a Prisma $transaction:
   - prisma.pairSession.create(...)
   - prisma.user.update({ xp: newXp, level: newLevel, streak: newStreak,
                          lastActiveAt: new Date() })

6. Return: { pairSession, xpEarned, newXp, newLevel, newStreak,
             leveledUp: newLevel > user.level }

─────────────────────────────────────────────
getSessions(limit = 20, offset = 0)
─────────────────────────────────────────────
- Fetch PairSessions where loggedById = me
- Include partnership → include user1, user2 to resolve partner name/avatar
- Order by createdAt desc, skip offset, take limit
- Also run a count query for the same filter (for pagination)
- Return: { sessions: SessionRow[], totalCount: number }

Shape each row as SessionRow (see Types section).

─────────────────────────────────────────────
getSessionStats()
─────────────────────────────────────────────
Single query — fetch from User:
  { xp, level, streak, _count: { pairSessions } }

Return: {
  totalSessions: number
  totalXp:       number
  currentStreak: number
  currentLevel:  number
  xpToNextLevel: 1000 - (xp % 1000)
}


## 2. Frontend — app/(app)/sessions/page.tsx

Two-column layout on desktop (grid), single column stacked on mobile.
Match the existing design system: DM Mono font, dark theme, --accent #6ecec8,
surface/border variables already used across the app.

─────────────────────────────────────────────
Page (server component)
─────────────────────────────────────────────
- Call getActivePartners() and getSessions(20) in parallel
- Pass partners + maxPartners to <LogSessionForm> (client component)
- Pass initial sessions + totalCount to <SessionList> (client component)

─────────────────────────────────────────────
LogSessionForm  (client component)
─────────────────────────────────────────────
Props: { partners: ActivePartner[], maxPartners: number }

Fields in order:

1. Partner selector
   - One clickable card per partner: avatar initials + first name
   - Selected = accent border + accent background tint
   - Auto-select if only 1 partner
   - If partners is empty: show a muted message "No active partners yet"
     with a link to /find-match — disable the submit button

2. Session type — toggle chips (not a <select>):
   CHECKIN → "Check-in"
   CODE_REVIEW → "Code review"
   LEARNING → "Learning"
   PAIR_PROGRAMMING → "Pair programming"
   One required. Default: CHECKIN.

3. Duration — <select>:
   15 | 30 | 45 | 60 | 90 minutes. Default: 45.

4. What did you work on? — <textarea>, optional.
   Placeholder: "Briefly describe what you covered in this session..."

5. Rate this session — 5 clickable stars, optional.

Submit button: "Log session → +{durationMins} XP"
Update XP preview live as duration changes (no async needed — just state).

On success response from logSession():
- Show inline banner: "Session logged! +{xpEarned} XP 🔥"
- If leveledUp is true, also show: "Level up! You're now Level {newLevel} 🎉"
- Reset type/duration/notes/rating fields, keep partner selected
- Call router.refresh() to reload the session list with the new entry

On error:
- PARTNER_LIMIT_REACHED → "You've reached your partner limit."
- UNAUTHORIZED → "Something went wrong — please refresh."
- Generic → show the error message

─────────────────────────────────────────────
SessionList  (client component)
─────────────────────────────────────────────
Props: { initialSessions: SessionRow[], totalCount: number }

Header row: "All Sessions" (left) + "{totalCount} total" (right, muted).

Empty state (no sessions): 
  "No sessions logged yet. Log your first session to start your streak."

Each session row:
- Partner avatar: colored initials. Pick bg color deterministically from
  partnerName (e.g. hash the name, pick from 5 preset accent colors) so
  the same partner always gets the same color
- Session type label (use the CHECKIN → "Check-in" mapping from above)
- Subtext: "with {partnerName} · {relative time} · {durationMins} min"
  Relative time: DateTime.fromISO(session.createdAt).toRelative()
  If user timezone is available: .setZone(tz).toRelative()
- XP pill right-aligned: "+{xpEarned} XP" in accent color

Pagination: show "Load more" button if sessions shown < totalCount.
On click, call getSessions(20, currentOffset) and append to list
(don't replace — append so the user doesn't lose scroll position).


## 3. Types  (types/sessions.ts)

import { SessionType } from '@prisma/client'

export type ActivePartner = {
  partnershipId: string
  partnerId:     string
  partnerName:   string
  partnerAvatar: string | null
}

export type SessionRow = {
  id:            string
  type:          SessionType
  durationMins:  number
  description?:  string
  rating?:       number
  xpEarned:      number
  createdAt:     string   // ISO string — serialize before passing to client
  partnerName:   string
  partnerAvatar: string | null
}

export type SessionFormData = {
  partnershipId: string
  type:          SessionType
  durationMins:  number
  description?:  string
  rating?:       number
}

export type LogSessionResult = {
  pairSession: SessionRow
  xpEarned:   number
  newXp:      number
  newLevel:   number
  newStreak:  number
  leveledUp:  boolean
}


## 4. Hook into existing pages

Dashboard:
- Replace hardcoded streak/session stats with getSessionStats() data
- Recent activity list: last 3 sessions from getSessions(3)

My Partners page:
- For each partner card, show last 3 sessions together:
  prisma.pairSession.findMany({
    where: { partnershipId: partnership.id },
    orderBy: { createdAt: 'desc' },
    take: 3
  })
- The "+ Log session" button on each partner card should navigate to
  /sessions with a ?partnershipId= query param so that partner is
  pre-selected in the form


## Notes
- Always use PairSession in variable names and comments — never "session"
  alone, which collides with Auth.js terminology in this codebase
- The $transaction in logSession is critical: if the XP update fails after
  the PairSession insert, the user would see a logged session with no XP
- Luxon's .toRelative() returns null if the date is invalid — add a
  fallback: ?? DateTime.fromISO(session.createdAt).toFormat('MMM d')
- The @@unique([user1Id, user2Id]) constraint on Partnership means the
  smaller ID must always be user1Id — verify your acceptRequest action
  enforces this, otherwise getActivePartners queries may miss partnerships