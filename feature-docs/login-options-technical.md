Build the Multiple Login Options feature for Waddle — a developer accountability partner app.
Stack: Next.js 16 App Router + Auth.js v5 + Prisma 7 + PostgreSQL (Supabase) + shadcn/ui + Tailwind v4.

## Current State

- Auth is GitHub-only via `lib/auth.config.ts` (single `GitHub` provider).
- `lib/auth.ts` exports `{ handlers, signIn, signOut, auth }` from NextAuth with PrismaAdapter.
- Landing page (`app/page.tsx`) renders a single `<LoginButton>` that calls `signIn('github')`.
- `components/landing/login-button.tsx` is a server-action form with a GitHub icon + "Continue with GitHub".
- Prisma schema already has `Account` (multi-provider ready), `Session`, `VerificationToken`, and `User.email`.

## Goal

Allow users to sign in with **GitHub**, **Google**, or **Email (magic link)**. Auto-link accounts that share the same email. Let users manage linked login methods in Account settings.

---

## 0. Environment Variables

Add to `.env.local` (and Vercel project settings):

```
# Existing
AUTH_GITHUB_ID=...
AUTH_GITHUB_SECRET=...

# New
AUTH_GOOGLE_ID=...
AUTH_GOOGLE_SECRET=...

# Email (magic link) — use Resend as the transport
AUTH_RESEND_KEY=...
EMAIL_FROM=noreply@pairwaddle.dev
```

---

## 1. Auth Config Changes

### `lib/auth.config.ts`

Add Google and Resend (email) providers:

```ts
import GitHub from 'next-auth/providers/github';
import Google from 'next-auth/providers/google';
import Resend from 'next-auth/providers/resend';

export const authConfig: NextAuthConfig = {
  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
    }),
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
    Resend({
      apiKey: process.env.AUTH_RESEND_KEY,
      from: process.env.EMAIL_FROM,
    }),
  ],
  pages: {
    signIn: '/',
    verifyRequest: '/check-email', // shown after magic link is sent
  },
};
```

### `lib/auth.ts`

Update the `signIn` callback to also store `googleId` when provider is `google`:

```ts
async signIn({ user, account, profile }) {
  if (account?.provider === 'github' && profile?.id && user.id) {
    await db.user.update({
      where: { id: user.id },
      data: { githubId: String(profile.id) },
    }).catch(() => {});
  }
  if (account?.provider === 'google' && profile?.sub && user.id) {
    await db.user.update({
      where: { id: user.id },
      data: { googleId: String(profile.sub) },
    }).catch(() => {});
  }
  return true;
},
```

### Account Linking

Auth.js + PrismaAdapter auto-links accounts when the email matches an existing `User` row. This satisfies the acceptance criteria — no custom logic needed. When GitHub and Google have **different** emails, they create separate `User` rows (edge case handled by default).

---

## 2. Prisma Schema Changes

### Migration: `add-google-id`

Add `googleId` to the `User` model:

```prisma
model User {
  // existing fields...
  githubId  String? @unique
  googleId  String? @unique   // <-- ADD
  // ...
}
```

Run:

```bash
npx prisma migrate dev --name add-google-id
pnpm db:generate
```

No other schema changes needed — `Account`, `VerificationToken` already exist and support multi-provider.

---

## 3. Landing Page UI Changes

### `components/landing/login-button.tsx` -> `components/landing/login-options.tsx`

Replace the single GitHub button with three options + email input flow.

> **Reference**: see `waddle-prototype-v3.html` lines 1308-1357 for the visual prototype.
> **Implementation**: use shadcn/ui `<Button>`, `<Input>`, Tailwind CSS, and Lucide icons (not raw SVGs).

**Component structure:**

```
LoginOptions (server component wrapper)
  └─ LoginOptionsClient ('use client')
       ├─ Login buttons view (default)
       │    ├─ GitHub button (server action form)
       │    ├─ Google button (server action form)
       │    ├─ "or" divider line
       │    └─ Email button → toggles to email view
       └─ Email view (shown when email mode active, hides buttons view)
            ├─ Email input (shadcn <Input>)
            ├─ "Send magic link" button (server action form)
            └─ "← Back to login options" link
```

**Two-view toggle**: client-side `useState<'options' | 'email'>` controls which view is shown. No routing, just state swap (matches the prototype's `showEmailView()` / `hideEmailView()` pattern).

**Server actions** (in the same file or `lib/actions/auth.ts`):

```ts
// GitHub
async () => { 'use server'; await signIn('github', { redirectTo: '/dashboard' }); }

// Google
async () => { 'use server'; await signIn('google', { redirectTo: '/dashboard' }); }

// Email (magic link)
async (formData: FormData) => {
  'use server';
  const email = formData.get('email') as string;
  await signIn('resend', { email, redirectTo: '/dashboard' });
}
```

**UI layout** (matching prototype hierarchy and visual weight):

All buttons are `w-full max-w-xs` (320px), stacked in a flex column with `gap-2`.

| Button | shadcn variant | Tailwind classes | Icon |
|--------|---------------|------------------|------|
| GitHub | `default` (primary) | `w-full gap-2.5 rounded-lg py-3 text-[0.8125rem] font-semibold hover:bg-teal-hover active:scale-[0.98]` | `<Github />` from `lucide-react` |
| Google | `outline` | `w-full gap-2.5 rounded-lg py-3 text-[0.8125rem] font-medium border-border hover:border-border-hv hover:bg-surface active:scale-[0.98]` | Google colored SVG (Lucide doesn't have a colored Google icon — use inline 4-color SVG like prototype) |
| Email | `ghost` | `w-full gap-2.5 rounded-lg py-3 text-[0.8125rem] font-medium text-text-dim hover:text-foreground hover:border hover:border-border active:scale-[0.98]` | `<Mail />` from `lucide-react` |

**Divider** (between Google and Email):
```tsx
<div className="flex w-full max-w-xs items-center gap-2.5 my-1">
  <div className="h-px flex-1 bg-border" />
  <span className="text-[0.6875rem] text-text-muted">or</span>
  <div className="h-px flex-1 bg-border" />
</div>
```

**Email view** (replaces buttons when active):
- `<Input type="email" placeholder="Enter your email address" />` — shadcn Input, full width, `bg-surface border-border focus:border-teal`
- `<Button>Send magic link</Button>` — primary variant, same style as GitHub button
- `<button className="text-[0.6875rem] text-text-muted underline hover:text-text-dim mt-1">← Back to login options</button>`

### `app/page.tsx`

Replace `<LoginButton />` with `<LoginOptions />`.

Update the privacy note to match prototype:

```
"Free to start · No credit card required"
"We only use your account to verify your identity — no access to your code or repositories."
```

---

## 4. Check Email Page

### `app/check-email/page.tsx`

Simple server component shown after magic link is sent:

```tsx
export default function CheckEmailPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center ...">
      <MailIcon />
      <h1>Check your email</h1>
      <p>We sent you a magic link. Click it to sign in.</p>
      <p className="text-text-muted">Didn't get it? Check spam or try again.</p>
      <Link href="/">Back to login</Link>
    </main>
  );
}
```

This page is public (outside the `(app)/` route group, no auth guard).

---

## 5. Account Settings — Linked Login Methods

### `app/(app)/profile/page.tsx` or `app/(app)/settings/page.tsx`

Add a "Login Methods" section that shows linked providers and allows adding/removing.

**Data fetching (server action in `lib/actions/account.ts`):**

```ts
async function getLinkedAccounts() {
  const session = await auth();
  const accounts = await db.account.findMany({
    where: { userId: session.user.id },
    select: { provider: true, providerAccountId: true, id: true },
  });
  // Also check if user has email set (for magic link)
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { email: true },
  });
  return { accounts, hasEmail: !!user?.email };
}
```

**UI:**

- List each linked provider with an icon and "Connected" badge
- "Add" button for unlinked providers → triggers `signIn('provider')` which auto-links
- "Remove" button for each linked provider → calls `removeAccount` server action
- Block removal if only 1 method remains → show error toast via ToastsManager pattern (or inline error)

**Server action — remove account:**

```ts
async function removeAccount(accountId: string) {
  const session = await auth();
  const count = await db.account.count({ where: { userId: session.user.id } });
  if (count <= 1) throw new Error('Cannot remove your only login method');
  await db.account.delete({ where: { id: accountId, userId: session.user.id } });
}
```

---

## 6. Edge Cases

| Scenario | Behavior |
|---|---|
| GitHub and Google have different emails | Separate User rows — no auto-link (Auth.js default) |
| User tries to remove last login method | `removeAccount` throws; UI shows error |
| Magic link expires | Auth.js shows default error; user can request a new link from landing page |
| User signs up with GitHub, later clicks Google with same email | PrismaAdapter links to existing User via email match |

---

## 7. Files Changed / Created

| File | Action |
|---|---|
| `lib/auth.config.ts` | Edit — add Google + Resend providers, add `verifyRequest` page |
| `lib/auth.ts` | Edit — add `googleId` write in `signIn` callback |
| `prisma/schema.prisma` | Edit — add `googleId String? @unique` to User |
| `components/landing/login-options.tsx` | Create — new multi-provider login UI |
| `components/landing/login-button.tsx` | Delete (or keep as re-export for backwards compat) |
| `app/page.tsx` | Edit — swap `LoginButton` for `LoginOptions`, update privacy copy |
| `app/check-email/page.tsx` | Create — magic link confirmation page |
| `lib/actions/account.ts` | Create — `getLinkedAccounts`, `removeAccount` |
| `app/(app)/profile/page.tsx` | Edit — add "Login Methods" section |
| `.env.local` | Edit — add Google + Resend env vars |

---

## 8. Implementation Order

1. **Env vars + providers** — add Google and Resend to `auth.config.ts`, add env vars
2. **Schema migration** — add `googleId`, run migrate + generate
3. **Landing page UI** — build `LoginOptions` component, update `app/page.tsx`
4. **Check email page** — create `app/check-email/page.tsx`
5. **signIn callback** — update to write `googleId`
6. **Account settings** — add linked methods UI + `removeAccount` action
7. **Test all flows** — GitHub, Google, Email, account linking, removal guard
