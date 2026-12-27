# AGENTS.md — Waddle

**Waddle** (PairWaddle) is a coding accountability partner matching app.

## Stack

- Next.js 16 App Router · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui
- Prisma 7 (`@prisma/adapter-pg`) on PostgreSQL (Supabase) · Supabase Realtime for notifications
- Auth.js v5, database sessions: **GitHub OAuth, Google OAuth, Resend email magic link** (`lib/auth.config.ts`)
- TanStack Query (server cache) · Zustand (UI state) · Zod + React Hook Form · Biome · Vitest · Playwright

## Commands

```bash
pnpm dev            # Dev server (localhost:3000)
pnpm build          # prisma generate + next build
pnpm lint           # Biome check
pnpm lint:fix       # Biome auto-fix — run before committing
pnpm test           # Vitest unit tests (jsdom)
pnpm test:watch     # Vitest watch mode
pnpm e2e            # Playwright (reads .env.test)
pnpm e2e:local      # Docker DB up → migrate → seed → Playwright → DB down
pnpm db:generate    # prisma generate
pnpm db:migrate     # prisma migrate dev (.env.local)
pnpm db:seed        # prisma db seed (.env.local)
pnpm db:setup       # run supabase/setup.sql (.env.local)
```

## Critical rules

- **No `middleware.ts`.** `app/(app)/layout.tsx` is the auth gate: no session → `redirect('/')`; onboarding incomplete → `redirect('/onboarding')`.
- **Mutations are server actions in `lib/actions/`** that return `Result<T>` (`lib/types/result.ts`). API routes only for Auth.js, email links, push subscriptions and dev tools.
- **No inline `style={{}}`.** Use Tailwind utilities and the tokens in `app/globals.css` (`@theme inline`).
- **Never hand-edit `components/ui/`** (generated shadcn/ui). Add with `npx shadcn@latest add <name>`.
- **`Session` ≠ `PairSession`.** `User.sessions` are auth sessions; `User.pairSessions` are pair coding sessions.
- **`@/*` maps to the project root.** No relative `../../` imports.
- **Biome, not ESLint.** A Husky hook blocks pushes with lint errors.
- Default to Server Components; add `'use client'` only for hooks, events or browser APIs, as deep as possible.
- Files `kebab-case`; components are `PascalCase` named exports; hooks `use-kebab-case.ts` → `useKebabCase`.
- Single quotes · 2-space indent · trailing commas · semicolons.

## Security rules

- **Never trust ids from cookies, params or forms.** Get the user from the session: `(await auth())?.user.id`.
- **Scope every query to the current user**, e.g. `where: { id, userId }` or `activePartnershipFilter(userId)` (`lib/partnerships.ts`).
- **New tables: enable RLS** in the migration — `ALTER TABLE "X" ENABLE ROW LEVEL SECURITY;` (see `prisma/migrations/*_enable_rls_*`).
- **Auth errors fail closed.** Missing session, bad token or thrown error → deny (`err('Unauthorized')`, redirect, `return null`); never continue.
- **Auth changes need tests**: unit (`lib/__tests__/auth-sign-in.test.ts`) and/or e2e (`e2e/tests/auth-gate.spec.ts`).
- Matching (`lib/matching.ts`) runs server-side only; never send raw user rows to the client.

## Docs

| Doc | Read when |
| --- | --------- |
| [`docs/ai/architecture.md`](docs/ai/architecture.md) | Adding a route, touching the app shell, styling with tokens, or adding env vars |
| [`docs/ai/business-logic.md`](docs/ai/business-logic.md) | Changing the schema, XP/streaks, badges, partnerships or match scoring |
| [`docs/ai/patterns.md`](docs/ai/patterns.md) | Writing a page, server action, form, hook or component |
| [`docs/ai/tanstack-query.md`](docs/ai/tanstack-query.md) | Adding client data fetching, query keys or cache invalidation |
