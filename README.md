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
| `pnpm db:generate` | Regenerate Prisma client after schema changes |
| `pnpm db:migrate`  | Run pending migrations (`prisma migrate dev`) |
| `pnpm db:seed`     | Seed the database with dev data               |

---

## Project structure

```
app/
  (auth)/           # Public routes (login)
  (app)/            # Authenticated routes (dashboard, matches, sessions…)
  api/              # Route handlers
components/
  ui/               # shadcn/ui primitives
  layout/           # Sidebar, topbar, bottom nav
  dashboard/        # Stat cards, XP bar, streak calendar
  matches/          # Match cards and filters
  sessions/         # Session form and list
  achievements/     # Badge grid and level progress
  shared/           # Avatar, tech tags, online dot
lib/
  auth.ts           # Auth.js config
  db.ts             # Prisma client singleton
  constants.ts      # TECH_SKILLS, GOAL_TYPES, XP_VALUES
  matching.ts       # Match score algorithm
  utils.ts          # cn() helper
  validations/      # Zod schemas
hooks/              # TanStack Query + Zustand hooks
types/              # Shared TypeScript types
prisma/
  schema.prisma     # Database schema
  seed.ts           # Dev seed data
generated/
  prisma/           # Auto-generated Prisma client (git-ignored)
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
