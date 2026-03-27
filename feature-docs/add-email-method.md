# Add Email Login Method — GitHub Users Without Email

## Problem

A user who signs up via GitHub with no public email has `user.email = null` in the DB. On the Account Preferences page, the Email row correctly shows "not connected" — but there is no action button, so there is no path to add email auth from the UI.

The existing `addLoginMethod(provider)` flow (set cookie → `signIn(provider)`) works for OAuth providers (GitHub, Google) but breaks down for email/Resend because:

- `signIn('resend', ...)` requires an email address upfront — there is nothing to redirect to like an OAuth consent screen
- Resend does not create `Account` records; it authenticates via `VerificationToken` matched by `user.email`
- Without special handling, `signIn('resend', { email })` would look up the email in the DB, find no user, and create a **new ghost user** instead of linking to the existing GitHub account

---

## Why the cookie approach doesn't work for email

The existing OAuth linking flow sets an `add-account-for` cookie, then redirects the user through the OAuth consent screen and back. The cookie survives because the entire round-trip happens in the same browser.

Magic links break this assumption. The link arrives in an email client and can be opened in **any** browser. If the user opens it in a different browser, the `add-account-for` cookie is absent, the `signIn` callback falls through to normal Resend behaviour, and Auth.js creates a **new ghost user** for that email instead of linking to the existing account.

The fix is to move the linking intent out of the cookie and into the database, keyed by the email address being verified, so it survives across browsers.

---

## Solution

Four coordinated changes:

### 1. New `PendingEmailLink` model in Prisma

**File:** `prisma/schema.prisma`

```prisma
model PendingEmailLink {
  id        String   @id @default(cuid())
  userId    String
  email     String   @unique
  expiresAt DateTime
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

A row is written when the user requests to add an email. It is consumed (deleted) once the `signIn` callback fires with a matching email.

### 2. New server action — `addEmailMethod(email: string)`

**File:** `lib/actions/account.ts`

- Validate with `z.string().email()`
- Check the email isn't already taken by a different user
- Upsert a `PendingEmailLink` row: `{ userId: session.user.id, email, expiresAt: now + 1h }`
- Call `await signIn('resend', { email, redirectTo: '/account-preferences' })`

No cookie is set.

### 3. Handle the email provider in the `signIn` callback

**File:** `lib/auth.ts`

After the existing OAuth account-linking block, add a separate branch for `account?.provider === 'resend'`:

```ts
if (account?.provider === 'resend' && user.email) {
  const pending = await db.pendingEmailLink.findUnique({
    where: { email: user.email },
  });
  if (pending && pending.expiresAt > new Date()) {
    await db.$transaction([
      db.user.update({ where: { id: pending.userId }, data: { email: user.email } }),
      db.pendingEmailLink.delete({ where: { email: user.email } }),
    ]);
    return '/account-preferences';
  }
}
```

If no pending row exists (normal sign-in, not an account-linking flow), the callback returns `true` and Auth.js proceeds as usual.

### 4. "Add email" dialog on the Email row

**File:** `components/profile/login-method-row.tsx`

When `provider === 'resend'` and `!linked`, show an **Add** button that opens a dialog with:

- An email `<Input>` field
- A submit button: "Send magic link"
- On submit: call `addEmailMethod(email)`
- On error (email taken, etc.): `toast.error(...)`

---

## Flow walkthrough

```
User (GitHub, no email) — Browser A
  → opens Account Preferences
  → clicks Add on the Email row
  → enters their email address, clicks "Send magic link"
    → addEmailMethod():
        validates email
        checks no conflict
        writes PendingEmailLink { userId, email, expiresAt }
        calls signIn('resend', { email }) → magic link sent
  → user opens magic link in Browser B (different browser, no session)
    → signIn callback fires:
        account.provider === 'resend'
        looks up PendingEmailLink by email → found, not expired
        updates user.email on the existing GitHub user
        deletes PendingEmailLink row
        returns '/account-preferences'
  → Browser B is now signed in as the GitHub user (with email set)
  → Browser A session is still valid (same user)
  → Email row on both browsers now shows "Connected"
```

---

## Edge cases

| Scenario | Handling |
|----------|----------|
| Email already belongs to another user | `addEmailMethod` returns error before writing the row or sending the link |
| User already has an email set | Add button not shown (`hasEmail` is true) |
| Magic link opened in a different browser | Works correctly — intent is in the DB, not the cookie |
| Magic link expires before clicking | Auth.js rejects the token; `PendingEmailLink` row is left behind and cleaned up on the next attempt or a periodic job |
| `PendingEmailLink` expires but magic link is still valid | Callback finds no pending row → falls through to normal Resend flow → creates a ghost user. This window is narrow (Auth.js `maxAge` is 1h, `PendingEmailLink.expiresAt` should match) |
| User clicks the magic link twice | Second click: Auth.js may reject the token as already used; if not, `PendingEmailLink` is already deleted, so the callback is a no-op |
| Concurrent add requests for the same email | `PendingEmailLink.email` is `@unique` — upsert means only the latest `userId` wins |

---

## Files to change

| File | Change |
|------|--------|
| `prisma/schema.prisma` | Add `PendingEmailLink` model |
| `lib/actions/account.ts` | Add `addEmailMethod(email)` server action |
| `lib/auth.ts` | Handle `provider === 'resend'` branch using `PendingEmailLink` lookup |
| `components/profile/login-method-row.tsx` | Show Add button + email dialog for resend row when `!linked` |
