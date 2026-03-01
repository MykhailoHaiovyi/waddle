# architecture.md — Waddle

## Tech stack

| Layer        | Choice                            | Notes                                          |
| ------------ | --------------------------------- | ---------------------------------------------- |
| Framework    | Next.js 16 (App Router)           | Server Components, layouts, route groups       |
| Language     | TypeScript 5 (strict)             | `@/*` alias maps to project root               |
| Styling      | Tailwind CSS v4 + shadcn/ui       | CSS vars in `globals.css`, `@theme inline`     |
| ORM          | Prisma 7 + `@prisma/adapter-pg`   | PrismaPg adapter with pg Pool                  |
| Database     | PostgreSQL (Supabase / Neon)      | Relational — partnerships, sessions, skills    |
| Auth         | Auth.js v5 (`next-auth@beta`)     | GitHub OAuth, database sessions, PrismaAdapter |
| Server state | TanStack React Query              | Caching + background refetch                   |
| Client state | Zustand                           | Notifications panel, optimistic UI             |
| Validation   | Zod + React Hook Form             | Shared schemas between API routes and forms    |
| Linting      | Biome 2.4.4                       | Replaces ESLint + Prettier; enforced via Husky |

---

## Route table

| URL             | Auth     | Status  | Notes                                               |
| --------------- | -------- | ------- | --------------------------------------------------- |
| `/`             | Public   | Done    | Landing page; redirects to `/dashboard` if authed   |
| `/dashboard`    | Required | Stub    |                                                     |
| `/matches`      | Required | Stub    |                                                     |
| `/partner`      | Required | Stub    |                                                     |
| `/sessions`     | Required | Stub    |                                                     |
| `/achievements` | Required | Stub    |                                                     |
| `/profile`      | Required | Stub    |                                                     |

Auth protection is layout-level only — `app/(app)/layout.tsx` calls `await auth()` and `redirect('/')` if no session. There is **no `middleware.ts`**.

---

## App shell layout

```
┌──────────────────────────────────────────────────┐
│  Topbar  h-[54px]  sticky top                    │
│  logo (mobile) | page title (desktop) | bell     │
├──────────┬───────────────────────────────────────┤
│ Sidebar  │  <main>                               │
│ w-[220px]│  p-4 lg:p-7                           │
│ desktop  │  pb-[86px] on mobile (bottom nav)     │
│ only     │                                       │
└──────────┴───────────────────────────────────────┘
  BottomNav  fixed bottom  mobile only
  5 tabs: Home · Match · Partner · Sessions · Profile
```

- Sidebar: `hidden` on mobile; content column has `lg:ml-55` offset.
- Active nav state: `pathname === href || pathname.startsWith(href + '/')` with `cn()`.
- BottomNav: `lg:hidden`.

**Files:**
- `components/layout/sidebar.tsx` — 220px fixed left, user card + LogoutButton
- `components/layout/topbar.tsx` — sticky top, 54px
- `components/layout/bottom-nav.tsx` — fixed bottom, mobile only
- `components/layout/notification-panel.tsx` — stub

---

## Design tokens

All tokens are CSS variables defined in `app/globals.css` and exposed via `@theme inline` as Tailwind utilities.

| Purpose         | Tailwind class(es)                    | Value     |
| --------------- | ------------------------------------- | --------- |
| Primary accent  | `bg-teal` `text-teal` `border-teal`   | `#6ecec8` |
| Primary hover   | `hover:bg-teal-hover`                 | `#7ed8d2` |
| Secondary accent| `bg-duck-blue`                        | `#4a9ab2` |
| Danger / alerts | `bg-coral` `text-coral`               | `#d94e48` |
| Card surface    | `bg-surface`                          | `#171717` |
| Nested surface  | `bg-surface2`                         | `#222222` |
| Page background | `bg-background`                       | `#0c0c0c` |
| Secondary text  | `text-text-muted`                     | `#66666e` |
| Tertiary text   | `text-text-dim`                       | `#9898a4` |
| Hover border    | `border-border-hv`                    | `#3d3d3d` |
| Warning         | `text-warning`                        | `#c4a23b` |

**Typography:**
- `font-sans` → DM Mono (monospace) — body and UI text
- `font-syne` → Syne — display headings

Both are loaded via `next/font/google` in `app/layout.tsx`.

---

## Environment variables

```bash
DATABASE_URL="postgresql://user:password@host:5432/waddle"
AUTH_SECRET="generate-with: openssl rand -base64 32"
AUTH_GITHUB_ID="your-github-oauth-app-id"
AUTH_GITHUB_SECRET="your-github-oauth-app-secret"
AUTH_URL="http://localhost:3000"
```

Copy `.env.example` → `.env.local`. Never commit `.env.local`.
`DATABASE_URL` must be exported in the shell before running any `pnpm db:*` command.

---

## Build status

### Done
- [x] Landing page — hero, features, GitHub login CTA
- [x] GitHub OAuth — Auth.js v5, PrismaAdapter, database sessions
- [x] App shell — Sidebar, Topbar, BottomNav, LogoutButton
- [x] Route protection — `(app)/layout.tsx` redirects unauthenticated users

### Next (recommended order)
- [ ] **Profile setup** — Onboarding form on first login (skills, goals, timezone, experience); gate dashboard behind profile completion check
- [ ] **Match browse** — `/matches`: query `isLooking: true` users, compute scores, render `MatchCard`; `MatchFilters` for experience / timezone / goal
- [ ] **Partner requests** — POST `/api/partner-requests`, PATCH `/api/partner-requests/[id]` accept/decline, notify on accept
- [ ] **Session log** — `SessionForm` + POST `/api/sessions`, XP award + streak update in a `db.$transaction`
- [ ] **Dashboard** — Stats (streak, XP, session count), `StreakCalendar`, `XpBar`, `ActivityTimeline`, suggested matches
- [ ] **Notifications** — Polling or SSE; mark-as-read; `NotificationPanel` in Topbar
- [ ] **Achievements** — Badge award after session log; `BadgeItem` grid on `/achievements`

### Known stubs — do not delete

These files exist but have no content yet:
- `app/(app)/*/page.tsx` — all route pages
- `hooks/use-matches.ts`, `hooks/use-notifications.ts`
- `lib/validations/session.ts`, `lib/validations/profile.ts`, `lib/validations/filters.ts`
- `prisma/seed.ts`
- `components/shared/tech-tag.tsx`, `components/shared/online-dot.tsx`

Pending migration `add-auth-tables` — run `pnpm db:migrate` once `DATABASE_URL` is available.
