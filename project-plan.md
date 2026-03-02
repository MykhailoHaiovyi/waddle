# waddle — Next.js Project Plan

## Tech Stack

| Layer        | Choice                                | Reason                                                                                |
| ------------ | ------------------------------------- | ------------------------------------------------------------------------------------- |
| Framework    | **Next.js 16** (App Router)           | Server Components, layouts, route groups, built-in API routes                         |
| Language     | **TypeScript**                        | Type safety across DB → API → UI                                                      |
| Styling      | **Tailwind CSS + shadcn/ui**          | Matches the prototype's component style; shadcn gives unstyled, composable primitives |
| ORM          | **Prisma**                            | Type-safe DB client, easy migrations, great DX                                        |
| Database     | **PostgreSQL** (via Neon or Supabase) | Relational model suits partnerships, sessions, skills                                 |
| Auth         | **Auth.js v5** (NextAuth)             | GitHub OAuth (already shown in prototype)                                             |
| Server state | **TanStack Query**                    | Caching, background refetch for matches/notifications                                 |
| Client state | **Zustand**                           | Notifications panel open/close, optimistic UI                                         |
| Validation   | **Zod**                               | Shared schemas between server actions and forms                                       |
| Forms        | **React Hook Form**                   | Profile and session log forms                                                         |

---

## Folder Structure

```
waddle/
│
├── app/                                  # Next.js App Router root
│   │
│   ├── (auth)/                           # Route group — unauthenticated pages
│   │   ├── layout.tsx                    # Centered, full-screen layout
│   │   ├── page.tsx                      # Landing page (hero, features, login CTA)
│   │   └── login/
│   │       └── page.tsx                  # GitHub OAuth sign-in (redirect from landing)
│   │
│   ├── (app)/                            # Route group — authenticated app shell
│   │   ├── layout.tsx                    # Auth check → redirect to / if no session
│   │                                     # Renders Sidebar + Topbar + BottomNav
│   │   ├── dashboard/
│   │   │   └── page.tsx
│   │   ├── matches/
│   │   │   └── page.tsx
│   │   ├── partner/
│   │   │   └── page.tsx
│   │   ├── sessions/
│   │   │   └── page.tsx
│   │   ├── achievements/
│   │   │   └── page.tsx
│   │   └── profile/
│   │       └── page.tsx
│   │
│   ├── api/
│   │   ├── auth/
│   │   │   └── [...nextauth]/
│   │   │       └── route.ts              # Auth.js handler
│   │   ├── matches/
│   │   │   └── route.ts                  # GET filtered matches
│   │   ├── partner-requests/
│   │   │   ├── route.ts                  # POST send request
│   │   │   └── [id]/
│   │   │       └── route.ts              # PATCH accept/decline
│   │   ├── sessions/
│   │   │   └── route.ts                  # GET list, POST log session
│   │   ├── notifications/
│   │   │   └── route.ts                  # GET list, PATCH mark read
│   │   └── users/
│   │       └── me/
│   │           └── route.ts              # GET/PATCH current user profile
│   │
│   ├── layout.tsx                        # Root layout (fonts, providers)
│   └── globals.css                       # Tailwind base + CSS variables
│
├── components/
│   │
│   ├── landing/                          # Landing page (logged-out state)
│   │   ├── hero.tsx                      # Logo, headline, description
│   │   ├── feature-list.tsx              # Matching / Streaks / Sessions highlights
│   │   └── login-button.tsx              # "Continue with GitHub" CTA
│   │
│   ├── ui/                               # shadcn/ui primitives (auto-generated)
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── badge.tsx
│   │   ├── input.tsx
│   │   ├── select.tsx
│   │   ├── switch.tsx
│   │   ├── textarea.tsx
│   │   ├── toggle-group.tsx
│   │   └── ...
│   │
│   ├── layout/                           # App shell components
│   │   ├── sidebar.tsx                   # Desktop sidebar (nav + user card + logout)
│   │   ├── bottom-nav.tsx                # Mobile bottom navigation
│   │   ├── topbar.tsx                    # Page title + notification bell
│   │   ├── notification-panel.tsx        # Dropdown notification list
│   │   └── logout-button.tsx             # Calls signOut(), redirects to /
│   │
│   ├── dashboard/
│   │   ├── stat-card.tsx                 # 7 / 23 / 4 stat blocks
│   │   ├── status-banner.tsx             # "Actively looking" + switch
│   │   ├── streak-calendar.tsx           # M T W T F S S dots
│   │   ├── xp-bar.tsx                    # XP progress + level badge
│   │   └── activity-timeline.tsx         # Recent activity list
│   │
│   ├── matches/
│   │   ├── match-card.tsx                # Full match card with actions
│   │   ├── match-card-mini.tsx           # Compact version for dashboard
│   │   └── match-filters.tsx             # Experience / timezone / goal selects
│   │
│   ├── sessions/
│   │   ├── session-form.tsx              # Log session form
│   │   └── session-row.tsx               # Single session list item
│   │
│   ├── achievements/
│   │   ├── badge-item.tsx                # Single badge (earned / locked)
│   │   └── level-progress.tsx            # Level number + XP bar block
│   │
│   └── shared/
│       ├── avatar.tsx                    # Rounded-square avatar with initials
│       ├── tech-tag.tsx                  # React / TypeScript / Go chips
│       └── online-dot.tsx                # Green / amber status indicator
│
├── lib/
│   ├── auth.ts                           # Auth.js config (GitHub provider)
│   ├── db.ts                             # Prisma client singleton
│   ├── utils.ts                          # cn(), formatXP(), xpToLevel()
│   ├── constants.ts                      # TECH_SKILLS, GOAL_TYPES, XP_VALUES
│   ├── matching.ts                       # Match score algorithm
│   └── validations/
│       ├── session.ts                    # Zod: log session schema
│       ├── profile.ts                    # Zod: update profile schema
│       └── filters.ts                    # Zod: match filter params
│
├── hooks/
│   ├── use-notifications.ts              # Zustand + polling/WS for notifications
│   ├── use-matches.ts                    # TanStack Query: fetch + filter matches
│   └── use-current-user.ts              # Auth session + profile data
│
├── types/
│   └── index.ts                          # Shared TS types (User, Match, Session…)
│
├── prisma/
│   ├── schema.prisma
│   └── seed.ts                           # Dev seed data
│
├── public/
│   └── favicon.ico
│
├── .env.local                            # Secrets (never commit)
├── .env.example                          # Template to share with team
├── next.config.ts
├── tailwind.config.ts
├── components.json                       # shadcn/ui config
└── tsconfig.json
```

---

## Database Schema (Prisma)

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── Enums ────────────────────────────────────────────────────

enum ExperienceLevel {
  JUNIOR
  MID
  SENIOR
}

enum GoalType {
  LEARNING_TOGETHER
  ACCOUNTABILITY
  PAIR_PROGRAMMING
  CODE_REVIEWS
}

enum SessionType {
  CHECKIN
  CODE_REVIEW
  LEARNING
  PAIR_PROGRAMMING
}

enum RequestStatus {
  PENDING
  ACCEPTED
  DECLINED
}

// ─── Core models ──────────────────────────────────────────────

model User {
  id          String          @id @default(cuid())
  githubId    String          @unique
  name        String
  email       String?         @unique
  avatar      String?
  city        String?
  timezone    String?         // "UTC+2"
  bio         String?
  experience  ExperienceLevel @default(MID)
  contactInfo String?         // Discord handle etc.

  // Gamification
  xp          Int     @default(0)
  level       Int     @default(1)
  streak      Int     @default(0)
  lastActiveAt DateTime?

  // Matching status
  isLooking   Boolean @default(true)

  // Relations
  skills            UserSkill[]
  goals             UserGoal[]
  sentRequests      PartnerRequest[]  @relation("Sender")
  receivedRequests  PartnerRequest[]  @relation("Receiver")
  partnerships1     Partnership[]     @relation("User1")
  partnerships2     Partnership[]     @relation("User2")
  sessions          Session[]
  badges            UserBadge[]
  notifications     Notification[]

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model Skill {
  id    String      @id @default(cuid())
  name  String      @unique   // "React", "TypeScript", "Go" …
  users UserSkill[]
}

model UserSkill {
  userId  String
  skillId String
  user    User  @relation(fields: [userId], references: [id], onDelete: Cascade)
  skill   Skill @relation(fields: [skillId], references: [id])

  @@id([userId, skillId])
}

model UserGoal {
  userId String
  goal   GoalType
  user   User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([userId, goal])
}

// ─── Partnerships ─────────────────────────────────────────────

model PartnerRequest {
  id         String        @id @default(cuid())
  senderId   String
  receiverId String
  status     RequestStatus @default(PENDING)
  sender     User          @relation("Sender",   fields: [senderId],   references: [id])
  receiver   User          @relation("Receiver", fields: [receiverId], references: [id])
  createdAt  DateTime      @default(now())

  @@unique([senderId, receiverId])
}

model Partnership {
  id        String    @id @default(cuid())
  user1Id   String
  user2Id   String
  user1     User      @relation("User1", fields: [user1Id], references: [id])
  user2     User      @relation("User2", fields: [user2Id], references: [id])
  sessions  Session[]
  startedAt DateTime  @default(now())
  endedAt   DateTime?

  @@unique([user1Id, user2Id])
}

// ─── Sessions ─────────────────────────────────────────────────

model Session {
  id            String      @id @default(cuid())
  partnershipId String
  partnership   Partnership @relation(fields: [partnershipId], references: [id])
  loggedById    String
  loggedBy      User        @relation(fields: [loggedById], references: [id])
  type          SessionType
  durationMins  Int
  description   String?
  rating        Int?        // 1–5
  xpEarned      Int
  createdAt     DateTime    @default(now())
}

// ─── Gamification ─────────────────────────────────────────────

model Badge {
  id          String      @id @default(cuid())
  slug        String      @unique  // "first-match", "on-fire"
  name        String
  description String
  emoji       String
  users       UserBadge[]
}

model UserBadge {
  userId   String
  badgeId  String
  user     User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  badge    Badge    @relation(fields: [badgeId], references: [id])
  earnedAt DateTime @default(now())

  @@id([userId, badgeId])
}

// ─── Notifications ────────────────────────────────────────────

model Notification {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  type      String   // "NEW_MATCH" | "REQUEST_ACCEPTED" | "STREAK" | "BADGE"
  message   String
  read      Boolean  @default(false)
  createdAt DateTime @default(now())
}
```

---

## Key Config Files

### `next.config.ts`

```ts
import type { NextConfig } from "next";

const config: NextConfig = {
  images: {
    remotePatterns: [
      { hostname: "avatars.githubusercontent.com" }, // GitHub avatars
    ],
  },
};

export default config;
```

### `tailwind.config.ts`

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["DM Mono", "monospace"],
        syne: ["Syne", "sans-serif"],
      },
      colors: {
        // Match the prototype's token system
        border: "hsl(var(--border))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
```

### `components.json` (shadcn/ui)

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "default",
  "rsc": true,
  "tsx": true,
  "tailwind": {
    "config": "tailwind.config.ts",
    "css": "app/globals.css",
    "baseColor": "zinc",
    "cssVariables": true
  },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils"
  }
}
```

### `.env.example`

```bash
# Database
DATABASE_URL="postgresql://user:password@host:5432/waddle"

# Auth.js
AUTH_SECRET="generate-with: openssl rand -base64 32"
AUTH_GITHUB_ID="your-github-oauth-app-id"
AUTH_GITHUB_SECRET="your-github-oauth-app-secret"
AUTH_URL="http://localhost:3000"
```

---

## Route Architecture

| URL             | Page                              | Auth     |
| --------------- | --------------------------------- | -------- |
| `/`             | Landing — hero, features, login CTA | Public |
| `/login`        | GitHub OAuth sign-in              | Public   |
| `/dashboard`    | Home, stats, streak               | Required |
| `/matches`      | Browse + filter matches           | Required |
| `/partner`      | Active partnership                | Required |
| `/sessions`     | Log + history                     | Required |
| `/achievements` | Badges + XP                       | Required |
| `/profile`      | Edit profile, settings, logout    | Required |

The `(app)/layout.tsx` wraps all authenticated routes with:

- Auth check → redirect to `/` (landing) if no session
- Renders `<Sidebar>`, `<Topbar>`, `<BottomNav>`, `<NotificationPanel>`
- Sets `pb-[68px]` on mobile for bottom nav clearance
- `<LogoutButton>` lives in `<Sidebar>` (desktop) and `/profile` page (mobile)

---

## Setup Steps

```bash
# 1. Scaffold
npx create-next-app@latest waddle \
  --typescript --tailwind --eslint \
  --app --src-dir false \
  --import-alias "@/*"

cd waddle

# 2. Install core deps
npm install prisma @prisma/client
npm install next-auth@beta           # Auth.js v5
npm install @tanstack/react-query
npm install zustand
npm install react-hook-form @hookform/resolvers zod

# 3. Init Prisma
npx prisma init
# → edit prisma/schema.prisma (paste schema above)
# → set DATABASE_URL in .env.local

# 4. Run first migration
npx prisma migrate dev --name init
npx prisma db seed                   # optional dev data

# 5. Init shadcn/ui
npx shadcn@latest init
# → paste components.json config above when prompted

# 6. Add shadcn components you'll use
npx shadcn@latest add button card badge input select \
  switch textarea toggle-group avatar separator

# 7. Start dev server
npm run dev
```

---

## Matching Algorithm (`lib/matching.ts`)

The match score (shown as "94%" in the prototype) is computed server-side:

```ts
export function computeMatchScore(viewer: User, candidate: User): number {
  let score = 0;

  // Skill overlap — up to 50 points
  const sharedSkills = viewer.skills.filter((s) =>
    candidate.skills.some((cs) => cs.skillId === s.skillId),
  );
  score += Math.min(sharedSkills.length / viewer.skills.length, 1) * 50;

  // Goal overlap — up to 25 points
  const sharedGoals = viewer.goals.filter((g) =>
    candidate.goals.some((cg) => cg.goal === g.goal),
  );
  score += Math.min(sharedGoals.length / viewer.goals.length, 1) * 25;

  // Timezone proximity — up to 15 points
  // (parse UTC offset, award points if ≤3h apart)
  const tzDiff = Math.abs(
    parseUTCOffset(viewer.timezone) - parseUTCOffset(candidate.timezone),
  );
  score += tzDiff <= 1 ? 15 : tzDiff <= 3 ? 8 : 0;

  // Experience parity — up to 10 points
  if (viewer.experience === candidate.experience) score += 10;
  else if (
    Math.abs(expToNum(viewer.experience) - expToNum(candidate.experience)) === 1
  )
    score += 5;

  return Math.round(score);
}
```

---

## XP System (`lib/constants.ts`)

```ts
export const XP_VALUES = {
  CHECKIN: 20,
  CODE_REVIEW: 30,
  LEARNING: 40,
  PAIR_PROGRAMMING: 50,
} satisfies Record<SessionType, number>;

export const XP_PER_LEVEL = 1000; // flat per level for now

export function xpToLevel(xp: number) {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}

export function xpToProgress(xp: number) {
  return (xp % XP_PER_LEVEL) / XP_PER_LEVEL; // 0–1
}
```

---

## What to Build First

Recommended order to reach a usable MVP:

1. **Landing page** — `/` route, hero section, feature highlights, "Continue with GitHub" CTA; this is the first screen every user sees and the redirect target after logout - DONE
2. **Auth** — GitHub OAuth via Auth.js, session middleware, redirect unauthenticated users to `/`, redirect authenticated users away from `/` - DONE
3. **Logout** — `signOut()` wired to `<LogoutButton>` in the sidebar (desktop) and profile page (mobile); always redirects back to `/` - Done
4. **Profile setup** — First-time onboarding form (skills, goals, timezone); shown after first login before reaching dashboard - DONE
5. **Match browse** — List users with score, filters, connect button - DOne
6. **Partner requests** — Send / accept / decline flow
7. **Session log** — Form + XP award + streak update
8. **Dashboard** — Pulls together stats, streak, activity, suggested matches
9. **Notifications** — On match accept, new session logged by partner
10. **Achievements** — Badge award logic triggered after session log
