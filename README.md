# Waddle

An app that matches developers with coding accountability partners. Find a partner, log pair sessions, earn XP and keep your streak going.

## Screenshots

The live demo is currently paused. See the screenshots below.

*Demo data*

![Dashboard](docs/images/dashboard.png)
![Discover partners](docs/images/discover.png)

## Features

- Sign in with GitHub, Google or an email magic link
- Onboarding: skills, goals, experience level, timezone
- Partner matching by score, with discover, requests and filters
- Pair session logging with confirmation by your partner
- XP, levels, streaks and achievement badges
- Real-time in-app notifications, Web Push and email alerts
- Installable PWA, mobile bottom nav

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui · Prisma 7 on PostgreSQL (Supabase) · Supabase Realtime · Auth.js v5 · TanStack Query · Zustand · Zod + React Hook Form · Resend · Biome · Vitest · Playwright

## Architecture

- Server Components by default; `app/(app)/layout.tsx` is the auth gate (no middleware).
- Mutations are server actions in `lib/actions/` returning `Result<T>`; API routes only for auth, push and dev tools.
- Client data goes through TanStack Query hooks in `hooks/`; UI state lives in Zustand stores.
- Prisma (`prisma/schema.prisma`) is the source of truth; every table has RLS enabled.
- Matching, XP and achievements are computed server-side in `lib/`. More detail in [`docs/ai/`](docs/ai).

## Run locally

Requires Node.js 20+, pnpm 9+ and a PostgreSQL database.

```bash
pnpm install
cp .env.example .env.local   # fill in DATABASE_URL, AUTH_SECRET and OAuth/Resend keys
pnpm db:migrate              # apply migrations
pnpm db:seed                 # optional dev data
pnpm dev                     # http://localhost:3000
```

For GitHub OAuth, set the callback URL to `http://localhost:3000/api/auth/callback/github`.

## Test

```bash
pnpm lint        # Biome
pnpm test        # Vitest unit tests
pnpm e2e:local   # Playwright: starts a Docker DB, migrates, seeds, runs, tears down
pnpm e2e         # Playwright against the DB in .env.test
```
