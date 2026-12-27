# architecture.md — Waddle

## Tech stack

| Layer        | Choice                            | Notes                                          |
| ------------ | --------------------------------- | ---------------------------------------------- |
| Framework    | Next.js 16 (App Router)           | Server Components, layouts, route groups       |
| Language     | TypeScript 5 (strict)             | `@/*` alias maps to project root               |
| Styling      | Tailwind CSS v4 + shadcn/ui       | CSS vars in `globals.css`, `@theme inline`     |
| ORM          | Prisma 7 + `@prisma/adapter-pg`   | PrismaPg adapter with pg Pool                  |
| Database     | PostgreSQL (Supabase)             | RLS on all tables except `Badge`, `Skill`     |
| Auth         | Auth.js v5 (`next-auth@beta`)     | GitHub, Google, Resend magic link; DB sessions |
| Server state | TanStack React Query              | Caching + background refetch                   |
| Realtime     | Supabase Realtime                 | Notification subscription                      |
| Client state | Zustand                           | UI state                                       |
| Testing      | Vitest, Playwright                | Unit in `__tests__/`, e2e in `e2e/tests/`      |
| Validation   | Zod + React Hook Form             | Shared schemas between actions and forms       |
| Linting      | Biome 2.4.4                       | Replaces ESLint + Prettier; enforced via Husky |

---

## Route table

| URL                        | Auth     | Notes                                                  |
| -------------------------- | -------- | ------------------------------------------------------ |
| `/`                        | Public   | Landing; redirects to `/dashboard` if authed           |
| `/check-email`             | Public   | Magic-link "check your inbox" (`verifyRequest` page)   |
| `/verify-email`            | Public   | Email verification result                              |
| `/onboarding`              | Required | Profile setup; required before `(app)` routes          |
| `/dashboard`               | Required | Stats, streak, XP, activity                            |
| `/matches`                 | Required | Match tabs (layout) — `/matches/discover`, `/matches/requests` |
| `/partner`                 | Required | Active partnerships                                    |
| `/sessions`                | Required | Log / confirm pair sessions                            |
| `/achievements`            | Required | Badges and level                                       |
| `/profile`                 | Required | Edit profile                                           |
| `/account-preferences`     | Required | Linked accounts, delete account                        |

API routes (`app/api/`):

| Route                              | Purpose                                  |
| ---------------------------------- | ---------------------------------------- |
| `auth/[...nextauth]`               | Auth.js handlers                         |
| `auth/verify-email-link`           | Email link verification                  |
| `push-subscription`                | Save / remove Web Push subscription      |
| `dev/notify`                       | Dev-only: create sample notifications    |

`app/(app)/layout.tsx` is the auth gate: no session → `/`, onboarding incomplete → `/onboarding`. There is **no `middleware.ts`**.

---

## App shell layout

```
┌──────────────────────────────────────────────────┐
│  Topbar  h-13.5 (lg:h-18.75)  sticky top         │
├──────────┬───────────────────────────────────────┤
│ Sidebar  │  <main>  p-4 lg:p-7, pb-24 on mobile  │
│ w-60     │                                       │
│ lg only  │                                       │
└──────────┴───────────────────────────────────────┘
  BottomNav  fixed bottom, lg:hidden, hides on scroll down
```

- Nav items live in `components/layout/nav-items.ts`; BottomNav omits Achievements and Account.
- Content column has `lg:ml-60` offset.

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
| Secondary text  | `text-text-muted`                     | `#8e8e9a` |
| Tertiary text   | `text-text-dim`                       | `#9898a4` |
| Hover border    | `border-border-hv`                    | `#3d3d3d` |
| Warning         | `text-warning`                        | `#c4a23b` |
| Danger (muted)  | `text-danger` `bg-danger-bg`          | `#c47878` |

**Typography:**
- `font-sans` → DM Mono (monospace) — body and UI text
- `font-syne` → Syne — display headings

Both are loaded via `next/font/google` in `app/layout.tsx`.

---

## Environment variables

See `.env.example`. Copy to `.env.local` (never commit it). E2E uses `.env.test`.

| Var | Used for |
| --- | -------- |
| `DATABASE_URL` | Prisma runtime connection |
| `DIRECT_URL` | Prisma CLI / migrations (`prisma.config.ts`) |
| `AUTH_SECRET`, `AUTH_URL` | Auth.js |
| `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | GitHub OAuth |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Google OAuth |
| `AUTH_RESEND_KEY`, `EMAIL_FROM` | Resend magic link + emails |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase Realtime client |
| `SUPABASE_JWT_SECRET` | Server-only; signs Supabase JWT in session callback |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_EMAIL` | Web Push (`lib/web-push.ts`) |
