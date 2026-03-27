# Custom Email Verification Flow for Account Linking

## Why this exists

The current `PendingEmailLink` + `signIn('resend', ...)` approach has a security vulnerability:

1. User A (GitHub, no email) enters `bob@example.com` in the Add Email dialog
2. `prepareEmailLink()` writes `user.email = 'bob@example.com'` immediately (so Auth.js can find the user by email when the magic link is clicked)
3. Before User A clicks the link, the real Bob visits the landing page, enters `bob@example.com`, and requests a sign-in link
4. Auth.js finds User A by email, sends Bob a magic link — Bob clicks it and gets signed into **User A's account**

The root cause is that Auth.js email sign-in works by looking up `user.email` in the database. Writing an unverified email to the user row makes that account claimable by whoever can receive email at that address.

**The fix**: never write `user.email` until the link is clicked and the token is verified. Use a custom route handler instead of Auth.js's magic link mechanism for the linking case.

---

## Flow overview

```
[Add Email dialog]
      │
      ▼
prepareEmailLink(email)                     [server action]
  ├── validate email format
  ├── check no other user owns this email
  ├── generate signed HMAC token
  ├── upsert PendingEmailLink { userId, email, token, expiresAt }
  └── send email via Resend API directly (NOT signIn('resend', ...))
         └── link: /api/auth/verify-email-link?token=<token>

[User opens link — any browser, any device]
      │
      ▼
GET /api/auth/verify-email-link?token=<token>   [route handler]
  ├── look up PendingEmailLink by token
  ├── check expiresAt not passed
  ├── re-verify HMAC signature
  ├── db.$transaction:
  │     ├── user.update { email, emailVerified: new Date() }
  │     └── pendingEmailLink.delete
  └── redirect('/account-preferences')
       └── user's existing GitHub session is unchanged
           — they land on the page already logged in
```

The user's session never changes. They stay authenticated with their existing GitHub session throughout. The email is only written to the user row after token verification.

---

## Implementation

### 1. `prisma/schema.prisma` — add `token` field

```prisma
model PendingEmailLink {
  id        String   @id @default(cuid())
  userId    String   @unique
  email     String   @unique
  token     String   @unique   // ← add this
  expiresAt DateTime
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

Run `pnpm db:generate && pnpm db:migrate` after.

### 2. `lib/actions/account.ts` — rewrite `prepareEmailLink`

```ts
import { randomBytes, createHmac } from 'node:crypto';
import { Resend } from 'resend';

function signToken(raw: string): string {
  return createHmac('sha256', process.env.AUTH_SECRET!)
    .update(raw)
    .digest('hex');
}

export async function prepareEmailLink(email: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error('UNAUTHORIZED');

  const parsed = z.email().safeParse(email);
  if (!parsed.success) throw new Error('Invalid email address');

  const conflict = await db.user.findFirst({
    where: { email: parsed.data, NOT: { id: session.user.id } },
    select: { id: true },
  });
  if (conflict) throw new Error('That email is already in use');

  // Generate a random token and sign it
  const raw = randomBytes(32).toString('hex');
  const token = signToken(raw);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await db.pendingEmailLink.upsert({
    where: { email: parsed.data },
    create: { userId: session.user.id, email: parsed.data, token, expiresAt },
    update: { userId: session.user.id, token, expiresAt },
  });

  const verifyUrl = `${process.env.AUTH_URL}/api/auth/verify-email-link?token=${raw}`;

  const resend = new Resend(process.env.AUTH_RESEND_KEY);
  await resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to: parsed.data,
    subject: 'Verify your email — Waddle',
    html: `<p>Click the link below to add this email to your Waddle account. The link expires in 1 hour.</p>
           <p><a href="${verifyUrl}">${verifyUrl}</a></p>
           <p>If you didn't request this, you can safely ignore this email.</p>`,
  });

  return parsed.data;
}
```

**Key difference from the old approach**: `user.email` is NOT written here. The link points to our own route, not to Auth.js's `/api/auth/callback/resend`.

Remove `sendEmailLink` — it's no longer needed. Update `add-email-dialog.tsx` to remove the hidden form.

### 3. `app/api/auth/verify-email-link/route.ts` — new route handler

```ts
import { NextRequest, NextResponse } from 'next/server';
import { createHmac } from 'node:crypto';
import { db } from '@/lib/db';

function signToken(raw: string): string {
  return createHmac('sha256', process.env.AUTH_SECRET!)
    .update(raw)
    .digest('hex');
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('token');
  if (!raw) return NextResponse.redirect(new URL('/account-preferences?error=InvalidLink', req.url));

  const token = signToken(raw);

  const pending = await db.pendingEmailLink.findUnique({ where: { token } });

  if (!pending || pending.expiresAt < new Date()) {
    return NextResponse.redirect(new URL('/account-preferences?error=LinkExpired', req.url));
  }

  await db.$transaction([
    db.user.update({
      where: { id: pending.userId },
      data: { email: pending.email, emailVerified: new Date() },
    }),
    db.pendingEmailLink.delete({ where: { token } }),
  ]);

  return NextResponse.redirect(new URL('/account-preferences', req.url));
}
```

The token stored in the DB is the HMAC of the raw value. Only the raw value travels in the URL. Even if the DB is compromised, an attacker can't craft a valid link without `AUTH_SECRET`.

### 4. `lib/auth.ts` — remove the Resend branch

Delete the block:

```ts
// REMOVE THIS:
if (account?.provider === 'resend' && user.email) {
  const pending = await db.pendingEmailLink.findUnique({ ... });
  ...
}
```

The `signIn` callback no longer needs to handle account linking for email — our route handler does it directly.

### 5. `components/profile/add-email-dialog.tsx` — simplify

Remove the hidden form and `requestSubmit()` pattern. `prepareEmailLink` no longer calls `signIn`, so it never redirects. The dialog just shows a success state.

```tsx
const onSubmit = async ({ email }: FormValues) => {
  setIsPending(true);
  try {
    await prepareEmailLink(email);
    setSent(true); // show "Check your email" message
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Failed to send verification email.');
  } finally {
    setIsPending(false);
  }
};
```

Add a `sent` state that replaces the form with: _"Check your inbox at {email}. Click the link to verify your address."_

---

## Security properties

| Threat | How it's handled |
|--------|-----------------|
| Real email owner signs in during pending verification | `user.email` is null until link clicked → Auth.js can't find User A by that email → no account takeover |
| Token guessed by brute force | 32 bytes of entropy → 2^256 possibilities; 1-hour TTL limits window |
| DB leak exposes tokens | Stored value is HMAC(token, AUTH_SECRET) — not redeemable without the secret |
| User enters wrong email | They receive the email, but clicking the link only updates their own account (userId is in the DB row, not the URL) |
| Expired link clicked | `expiresAt < new Date()` check → redirects to `/account-preferences?error=LinkExpired` |
| Same email linked concurrently | `pendingEmailLink.upsert` (unique on email) + DB transaction prevents duplicates |

---

## Environment variables required

| Variable | Purpose |
|----------|---------|
| `AUTH_SECRET` | Signs tokens (already required by Auth.js) |
| `AUTH_RESEND_KEY` | Resend API key (already used by the Resend provider) |
| `EMAIL_FROM` | From address for outgoing email (e.g. `Waddle <noreply@mail.waddle.dev>`) |
| `AUTH_URL` | Base URL for building the verify link (Auth.js v5) |

---

## What changes vs. the current implementation

| | Current | New |
|---|---------|-----|
| Email written to user row | At initiation (unverified) | At verification (always verified) |
| Magic link sent by | Auth.js `signIn('resend', ...)` | Resend API directly |
| Link destination | `/api/auth/callback/resend` | `/api/auth/verify-email-link` |
| Session change on verify | New session created by Auth.js | No change — existing GitHub session kept |
| Auth.js signIn callback involved | Yes — fires at initiation + verification | No |
| Token storage | Not stored (Auth.js uses VerificationToken) | HMAC stored in PendingEmailLink |
| Dialog UX after submit | Redirects away immediately | Shows "Check your inbox" in-place |
