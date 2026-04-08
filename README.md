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
  layout.tsx                # Root layout — fonts, globals.css
  page.tsx                  # Landing page (public) — redirects to /dashboard if authed
  globals.css               # Tailwind v4 base + design tokens (@theme inline)
  manifest.ts               # PWA manifest
  robots.ts
  (app)/                    # Authenticated routes (auth gate in layout.tsx)
    layout.tsx              # Auth guard + app shell (Sidebar, Topbar, BottomNav)
    dashboard/page.tsx
    matches/
      page.tsx              # Matched users tab
      discover/page.tsx     # Discover new matches
      requests/page.tsx     # Incoming partner requests
      layout.tsx            # Shared matches tab bar
    partner/page.tsx
    sessions/page.tsx
    achievements/page.tsx
    profile/page.tsx
    account-preferences/page.tsx
  onboarding/               # Public onboarding flow (own layout)
    layout.tsx
    page.tsx
  check-email/page.tsx      # Email link sent confirmation
  verify-email/page.tsx     # Email link verification landing
  api/
    auth/[...nextauth]/route.ts   # Auth.js handler
    auth/verify-email-link/route.ts
    push-subscription/route.ts    # Web Push subscription management
    dev/notify/route.ts           # Dev-only notification trigger
components/
  ui/                       # shadcn/ui primitives — DO NOT EDIT
  layout/
    sidebar.tsx
    topbar.tsx
    bottom-nav.tsx
    nav-items.ts
    notification-panel/     # NotificationPanel (desktop + mobile), NotificationRow
  dashboard/                # StatCard, StatusBanner, StreakCalendar, XpBar, ActivityTimeline
                            # DashboardClient (lazy-loaded sections), DashboardSkeleton
  matches/                  # MatchCard, MatchCardMini, MatchFilters, DiscoverBrowser
                            # IncomingRequests, MatchesTabBar, skeletons
  sessions/                 # SessionForm, SessionRow, SessionList, LogSessionForm
                            # StarRating, DurationSelect, SessionTypeChips, skeletons
  achievements/             # AchievementsGrid, AchievementsModal, BadgeItem, LevelProgress
  onboarding/               # OnboardingWizard + steps (name, skills, goals, level, timezone, contact)
  partners/                 # PartnerCard, EndPartnershipDialog, LogSessionModal, skeletons
  profile/                  # ProfileForm, NotificationPreferences, LoginMethodsSection
                            # AddEmailDialog, DeleteAccountDialog, AccountPreferencesClient
  providers/                # QueryProvider, PushSubscriptionProvider
  landing/                  # Hero, FeatureList, LoginOptions
  shared/                   # DuckLogo, Avatar, TechTag, OnlineDot, LogoutButton, VirtualizedSelect
  dev/                      # SimulatePartnerSessionButton (dev-only)
  __tests__/                # Component unit tests (Vitest)
lib/
  auth.ts                   # Auth.js config (PrismaAdapter, GitHub OAuth)
  auth.config.ts            # GitHub provider + pages.signIn
  db.ts                     # Prisma client singleton
  matching.ts               # computeMatchScore() — server-side only
  utils.ts                  # cn() helper
  achievements.ts           # Achievement unlock logic
  notifications.ts          # Notification creation helpers
  partnerships.ts           # Partnership helpers
  sessions.ts               # Session helpers
  email-token.ts            # Email verification token helpers
  web-push.ts               # Web Push notification dispatch
  get-query-client.ts       # Server-side TanStack Query client (React cache)
  invalidation-batcher.ts   # Batched query key invalidation
  notification-nav-map.ts   # Notification type → nav route mapping
  notification-query-map.ts # Notification type → query key mapping
  actions/                  # Server Actions (grouped by domain)
    account.ts
    auth.ts
    dashboard.ts
    matches.ts
    match-scores.ts
    notifications.ts
    onboarding.ts
    user-achievements.ts
    dev.ts
    achievements/           # queries.ts · mutations.ts · index.ts
    partner-requests/       # queries.ts · mutations.tsx · index.ts
    partnerships/           # queries.ts · mutations.tsx · index.ts
    profile/                # queries.ts · mutations.ts · index.ts
    sessions/               # queries.ts · mutations.tsx · partners.ts · index.ts
  constants/
    achievements.ts · experience-levels.ts · goal-types.ts
    pair-sessions.ts · storage.ts · tech-skills.ts · timezones.ts · xp.ts · index.ts
  emails/                   # Resend integration + React Email templates
    config.ts · resend.ts · send-email.ts · can-email-user.ts
    templates/              # partner-request-{received,accepted,declined}.tsx
                            # session-confirmation-request.tsx · session-confirmed.tsx
                            # session-rejected.tsx
  supabase/                 # Supabase realtime/Postgres client helpers
    client.ts · server.ts · browser-client.ts
  services/
    notification-service.tsx
  types/
    result.ts               # Result<T, E> type
  validations/
    filters.ts · onboarding.ts · profile.ts · session.ts
  __tests__/                # lib unit tests (Vitest)
hooks/                      # TanStack Query hooks, grouped by domain
  achievements/             # use-achievements.ts · use-user-achievements.ts
  auth/                     # use-current-user.ts
  dashboard/                # use-dashboard.ts
  matches/                  # use-matches.ts · use-requests.ts
  notifications/            # use-notifications.ts · use-notifications-subscription.ts
  partners/                 # use-my-partners.ts · use-send-partner-request.ts
                            # use-respond-to-request.ts · use-end-partnership.ts
  profile/                  # use-profile.ts · use-update-profile.ts
                            # use-delete-account.ts · use-linked-accounts.ts
  sessions/                 # use-sessions.ts · use-log-session.ts · use-confirm-session.ts
                            # use-reject-session.ts · use-active-partners.ts
  shared/                   # use-invalidate.ts
  ui/                       # use-nav-prefetch.ts · use-nav-badges.ts · use-pwa-install.ts
                            # use-push-subscription.ts · use-scroll-direction.ts
types/
  index.ts                  # User, Match, PairSession, Notification, etc.
  dashboard.ts
  sessions.ts
  next-auth.d.ts            # Augments Session with user.id
  biome.d.ts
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
