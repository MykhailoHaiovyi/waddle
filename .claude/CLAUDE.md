# CLAUDE.md — Waddle

**Waddle** is a coding accountability partner matching app.
Next.js 16 App Router · TypeScript · Tailwind CSS v4 · shadcn/ui · Prisma 7 · Auth.js v5 (GitHub OAuth).

---

## Critical rules

- **No `middleware.ts`** — auth is enforced by `app/(app)/layout.tsx` via `await auth()` + `redirect('/')`.
- **No inline `style={{}}`** — all CSS via Tailwind utilities or CSS variables only.
- **Never hand-edit `components/ui/`** — shadcn/ui generated files. Add with `npx shadcn@latest add <name>`.
- **Tailwind v4** — theme tokens live in `@theme inline` inside `app/globals.css`. Never touch `tailwind.config.ts` for colors.
- **`Session` ≠ `PairSession`** — `User.sessions` are Auth.js database sessions; `User.pairSessions` are pair coding sessions.
- **`@/*` alias** maps to the project root — never use relative `../../` imports.
- **Biome, not ESLint** — run `pnpm lint:fix` to auto-fix. Husky blocks pushes with lint errors.

---

## Commands

```bash
pnpm dev          # Start dev server (localhost:3000)
pnpm build        # Production build
pnpm lint         # Biome check
pnpm lint:fix     # Biome auto-fix (run before committing)
pnpm format       # Biome format --write

pnpm db:generate  # prisma generate (after schema changes)
pnpm db:migrate   # prisma migrate dev (requires DATABASE_URL)
pnpm db:seed      # prisma db seed
```

---

## Repository structure

```
app/
  layout.tsx              # Root layout — fonts, globals.css
  page.tsx                # Landing page (public) — redirects to /dashboard if authed
  globals.css             # Tailwind v4 base + all design tokens (@theme inline)
  (app)/
    layout.tsx            # Auth guard + renders Sidebar, Topbar, BottomNav
    dashboard/page.tsx
    matches/page.tsx
    partner/page.tsx
    sessions/page.tsx
    achievements/page.tsx
    profile/page.tsx
  api/
    auth/[...nextauth]/route.ts
    users/me/route.ts
    matches/route.ts
    partner-requests/route.ts
    partner-requests/[id]/route.ts
    sessions/route.ts
    notifications/route.ts

components/
  ui/          # shadcn/ui primitives — DO NOT EDIT
  layout/      # Sidebar, Topbar, BottomNav, NotificationPanel
  landing/     # Hero, FeatureList, LoginButton
  shared/      # DuckLogo, LogoutButton, Avatar, TechTag, OnlineDot
  dashboard/   # StatCard, StatusBanner, StreakCalendar, XpBar, ActivityTimeline
  matches/     # MatchCard, MatchCardMini, MatchFilters
  sessions/    # SessionForm, SessionRow
  achievements/# BadgeItem, LevelProgress

lib/
  auth.ts           # NextAuth export: { handlers, signIn, signOut, auth }
  auth.config.ts    # GitHub provider + pages.signIn: '/'
  db.ts             # Prisma singleton (PrismaPg + pg.Pool)
  utils.ts          # cn() only
  constants.ts      # TECH_SKILLS, GOAL_TYPES, XP_VALUES, xpToLevel()
  matching.ts       # computeMatchScore(viewer, candidate): number
  validations/      # Zod schemas: session.ts, profile.ts, filters.ts

hooks/
  use-current-user.ts   # useSession() → session?.user
  use-matches.ts        # TanStack Query (stub)
  use-notifications.ts  # Zustand + polling (stub)

types/
  index.ts         # User, UserWithRelations, Match, PairSession, etc.
  next-auth.d.ts   # Augments Session with user.id: string

prisma/
  schema.prisma    # Source of truth for DB schema
  seed.ts          # Dev seed (stub)
```

---

## Architecture

- **Auth**: GitHub OAuth → PrismaAdapter → database sessions. `(app)/layout.tsx` is the sole auth gate.
- **Data fetching**: Server Components query `db` directly. Client Components use TanStack Query hooks in `hooks/`.
- **State**: Zustand for UI state (notifications panel). TanStack Query for server cache.
- **Validation**: Zod schemas in `lib/validations/` — shared between API routes (`safeParse`) and forms (`zodResolver`).
- **Matching**: `computeMatchScore()` always runs server-side. Never expose raw user data to the client.

See [`docs/architecture.md`](./docs/architecture.md) for routes, app shell layout, design tokens, and build status.

---

## Coding conventions

### Server vs Client Components

Default to Server Components. Add `'use client'` only when the component needs hooks, event handlers, or browser APIs. Push the boundary as far down the tree as possible.

### Naming

| Thing      | Convention                            |
| ---------- | ------------------------------------- |
| Files      | `kebab-case.tsx`                      |
| Components | `PascalCase` named export             |
| Hooks      | `use-kebab-case.ts` → `useKebabCase`  |
| Types      | `PascalCase` in `types/index.ts`      |
| DB fields  | `camelCase` (Prisma schema convention)|

### Import order (enforced by Biome)

```ts
// 1. React / Next.js
// 2. Third-party packages
// 3. Internal: @/lib, @/hooks, @/components, @/types
import type { User } from '@/types'; // type-only imports last in each group
```

### Formatting

Single quotes · 2-space indent · trailing commas · semicolons always.
`pnpm lint:fix` handles formatting automatically.

### Styling

Use design tokens from `app/globals.css` — see [`docs/architecture.md`](./docs/architecture.md#design-tokens) for the full token table.
Group classNames: layout → spacing → typography → color → state.

---

## Detailed docs

| Doc | Contents |
| --- | -------- |
| [`docs/architecture.md`](./docs/architecture.md) | Route table, app shell diagram, design tokens, env vars, build status |
| [`docs/business-logic.md`](./docs/business-logic.md) | DB schema, enums, XP system, matching algorithm |
| [`docs/patterns.md`](./docs/patterns.md) | Code templates: pages, API routes, forms, hooks, components |
