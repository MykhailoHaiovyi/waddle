# Production Setup — Waddle

Step-by-step guide to deploying Waddle to a new environment (production, staging, or a fresh dev clone).

---

## Prerequisites

- A **Supabase** project (free tier works)
- A **GitHub OAuth App** for authentication
- A hosting platform that supports Next.js (Vercel recommended)

---

## 1. Supabase project

### Connection strings

In the Supabase dashboard go to **Settings → Database → Connection string**.

| Use | String to copy |
|-----|----------------|
| `DATABASE_URL` | **Session mode** pooler URI (port 5432) — used by Prisma |
| Direct connection | Only needed if you run `prisma migrate dev` locally |

> Prisma requires the session-mode pooler (port 5432), not the transaction-mode pooler (port 6543).

### API keys

Go to **Settings → API**:

| Variable | Where to find it |
|----------|-----------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `anon` / `public` key |
| `SUPABASE_JWT_SECRET` | **Legacy JWT Secret** tab (not the current ECC key) |

---

## 2. GitHub OAuth App

Go to **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**:

| Field | Value |
|-------|-------|
| Homepage URL | `https://your-domain.com` |
| Authorization callback URL | `https://your-domain.com/api/auth/callback/github` |

Copy the **Client ID** → `AUTH_GITHUB_ID`
Generate a **Client secret** → `AUTH_GITHUB_SECRET`

---

## 3. Environment variables

Set all of the following in your hosting platform (Vercel → Project Settings → Environment Variables):

```bash
# Database
DATABASE_URL="postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:5432/postgres"

# Auth.js
AUTH_SECRET=""          # openssl rand -base64 32
AUTH_GITHUB_ID=""
AUTH_GITHUB_SECRET=""
AUTH_URL=""             # https://your-domain.com

# Supabase
NEXT_PUBLIC_SUPABASE_URL="https://<ref>.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY=""
SUPABASE_JWT_SECRET=""  # Legacy JWT Secret — server-only, never prefix with NEXT_PUBLIC_
```

---

## 4. Database migrations

Run Prisma migrations against the production database:

```bash
DATABASE_URL="<production-url>" pnpm db:migrate
```

Or if deploying via CI, use `migrate deploy` (no shadow database, safe for production):

```bash
DATABASE_URL="<production-url>" pnpm prisma migrate deploy
```

> `migrate deploy` applies pending migrations without prompting. Use this in CI/CD pipelines.
> `migrate dev` is for local development only — it creates a shadow database for validation.

---

## 5. Supabase setup

Run the Supabase-specific configuration (Realtime, RLS, grants). This cannot be a Prisma migration because it uses Supabase-specific roles and publications not present in a standard PostgreSQL instance.

```bash
DATABASE_URL="<production-url>" pnpm db:setup
```

This runs [`supabase/setup.sql`](../supabase/setup.sql) via Prisma and configures:

- Adds `Notification` to the `supabase_realtime` publication
- Sets `REPLICA IDENTITY FULL` (required for filtered Realtime subscriptions)
- Grants `SELECT` on `Notification` to `anon` and `authenticated` roles
- Enables Row Level Security on `Notification`
- Creates the RLS policy: users receive only their own notifications

> **Only needs to run once per environment.** Re-running is safe — Postgres will error on duplicate policy/grant, so wrap in a transaction or check first if automating.

---

## 6. Deploy

```bash
pnpm build   # verify the build passes locally before pushing
```

Push to your hosting platform. On Vercel, connecting the GitHub repo handles deploys automatically.

---

## Checklist

- [ ] Supabase project created
- [ ] `DATABASE_URL` uses session-mode pooler (port 5432)
- [ ] `SUPABASE_JWT_SECRET` is the **Legacy** HS256 secret (not the ECC key)
- [ ] GitHub OAuth app callback URL set to production domain
- [ ] All env vars set in hosting platform
- [ ] `pnpm db:migrate` (or `prisma migrate deploy`) run against production DB
- [ ] `pnpm db:setup` run against production DB
- [ ] Build passes (`pnpm build`)

---

## Troubleshooting

**Realtime notifications not arriving**
- Confirm `Notification` table has Realtime enabled: Supabase dashboard → Database → Replication
- Confirm `pnpm db:setup` was run (check with: `SELECT tablename FROM pg_publication_tables WHERE pubname = 'supabase_realtime'`)
- Confirm `SUPABASE_JWT_SECRET` is the Legacy HS256 secret, not the ECC key

**Auth redirect loop**
- `AUTH_URL` must match the exact domain (including `https://`)
- GitHub OAuth callback URL must match `AUTH_URL/api/auth/callback/github`

**Database connection errors**
- Use port **5432** (session pooler), not 6543 (transaction pooler) for Prisma
- Prisma does not support transaction-mode pooler without `pgbouncer=true` in the connection string
