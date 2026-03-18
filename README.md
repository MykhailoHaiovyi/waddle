# Waddle

An accountability partner platform for developers. Find a partner, log sessions, earn XP, and stay consistent.

## Tech Stack

- **Framework** — Next.js 16 (App Router, Turbopack)
- **Language** — TypeScript 5
- **Styling** — Tailwind CSS 4 + shadcn/ui
- **ORM** — Prisma 7 (driver adapter: `@prisma/adapter-pg`)
- **Database** — PostgreSQL (Neon / Supabase / local)
- **Auth** — Auth.js v5 (GitHub OAuth)
- **Server state** — TanStack Query
- **Client state** — Zustand
- **Forms** — React Hook Form + Zod

---

## Prerequisites

- Node.js 20+
- pnpm 9+
- A PostgreSQL database (local or hosted)
- A GitHub OAuth App

---

## 1. Clone and install

```bash
git clone <repo-url>
cd waddle
pnpm install
```

---

## 2. Environment variables

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

```bash
# PostgreSQL connection string
DATABASE_URL="postgresql://user:password@host:5432/waddle"

# Auth.js — generate with: openssl rand -base64 32
AUTH_SECRET="..."

# GitHub OAuth App (github.com/settings/developers)
AUTH_GITHUB_ID="..."
AUTH_GITHUB_SECRET="..."

AUTH_URL="http://localhost:3000"
```

### Creating a GitHub OAuth App

1. Go to **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**
2. Set **Homepage URL** to `http://localhost:3000`
3. Set **Authorization callback URL** to `http://localhost:3000/api/auth/callback/github`
4. Copy the **Client ID** and generate a **Client Secret**

---

## 3. Database setup

Run the initial migration (creates all tables):

```bash
pnpm db:migrate
```

Optionally seed with dev data:

```bash
pnpm db:seed
```

---

## 4. Start the dev server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Available scripts

| Script             | Description                                   |
| ------------------ | --------------------------------------------- |
| `pnpm dev`         | Start dev server (Turbopack)                  |
| `pnpm build`       | Production build                              |
| `pnpm start`       | Start production server                       |
| `pnpm lint`        | Run Biome linting                             |
| `pnpm lint:fix`    | Biome auto-fix                                |
| `pnpm format`      | Biome format --write                          |
| `pnpm test`        | Run tests (Vitest)                            |
| `pnpm test:watch`  | Run tests in watch mode                       |
| `pnpm db:generate` | Regenerate Prisma client after schema changes |
| `pnpm db:migrate`  | Run pending migrations (`prisma migrate dev`) |
| `pnpm db:seed`     | Seed the database with dev data               |
| `pnpm db:setup`    | Run Supabase setup SQL                        |

---

## Project structure

```
app/
  (app)/                    # Authenticated routes (auth gate in layout.tsx)
    layout.tsx              # Auth guard + app shell (Sidebar, Topbar, BottomNav)
    dashboard/
    matches/
    partner/
    sessions/
    achievements/
    profile/
    account-preferences/
    onboarding/
  api/                      # Route handlers (data mutations use Server Actions instead)
    auth/[...nextauth]/     # Auth.js handler
    dev/notify/             # Dev-only notification trigger
  layout.tsx                # Root layout — fonts, globals.css
  page.tsx                  # Landing page (public) — redirects to /dashboard if authed
  globals.css               # Tailwind v4 base + design tokens (@theme inline)
components/
  ui/                       # shadcn/ui primitives — DO NOT EDIT
  layout/                   # Sidebar, Topbar, BottomNav
  dashboard/                # StatCard, XpBar, StreakCalendar, ActivityTimeline
  matches/                  # MatchCard, MatchFilters
  sessions/                 # SessionForm, SessionRow
  achievements/             # BadgeItem, LevelProgress
  onboarding/               # Onboarding flow components
  partners/                 # Partner-related components
  profile/                  # Profile page components
  providers/                # React context providers
  landing/                  # Hero, FeatureList, LoginButton
  shared/                   # DuckLogo, Avatar, TechTag, OnlineDot
lib/
  auth.ts                   # Auth.js config (PrismaAdapter, GitHub OAuth)
  auth.config.ts            # GitHub provider + pages.signIn
  db.ts                     # Prisma client singleton
  matching.ts               # computeMatchScore() — server-side only
  utils.ts                  # cn() helper
  achievements.ts           # Achievement logic
  notifications.ts          # Notification helpers
  partnerships.ts           # Partnership helpers
  sessions.ts               # Session helpers
  actions/                  # Server Actions for all mutations
    achievements.ts
    dashboard.ts
    matches.ts
    notifications.ts
    onboarding.ts
    partner-request.ts
    partnerships.ts
    profile.ts
    sessions.ts
    user-achievements.ts
  constants/                # App-wide constants
    achievements.ts
    experience-levels.ts
    goal-types.ts
    index.ts
    pair-sessions.ts
    tech-skills.ts
    timezones.ts
    xp.ts
  validations/              # Zod schemas
    filters.ts
    onboarding.ts
    profile.ts
    session.ts
hooks/
  use-achievements.ts
  use-active-partners.ts
  use-current-user.ts
  use-dashboard.ts
  use-invalidate.ts
  use-matches.ts
  use-my-partners.ts
  use-nav-prefetch.ts
  use-notifications.ts
  use-profile.ts
  use-requests.ts
  use-sessions.ts
  use-user-achievements.ts
types/
  index.ts                  # User, Match, PairSession, etc.
  dashboard.ts
  sessions.ts
  next-auth.d.ts            # Augments Session with user.id
prisma/
  schema.prisma             # Database schema (source of truth)
  seed.ts                   # Dev seed data
generated/
  prisma/                   # Auto-generated Prisma client (git-ignored)
```

---

## After changing the schema

```bash
pnpm db:migrate      # apply changes to the DB
pnpm db:generate     # regenerate the TypeScript client
```

---

## Deployment

Set the same environment variables in your hosting provider (Vercel, Railway, Fly, etc.) and run:

```bash
pnpm build
```

Make sure `DATABASE_URL` points to your production database and run `prisma migrate deploy` (not `dev`) in CI.
