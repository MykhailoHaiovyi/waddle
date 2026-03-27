# Security Review — `feature/login-opts`

Review of changes introduced in the `feature/login-opts` branch vs `origin/main`.
Covers auth, account linking, email verification, and supporting UI.

---

## Fixed

### ~~HIGH — `allowDangerousEmailAccountLinking` enables account takeover~~

**Fixed in:** `lib/auth.config.ts`, `lib/auth.ts`, `app/page.tsx`, `components/landing/login-options.tsx`

Removed the flag from both providers. Email collisions are now intercepted in the `signIn` callback — if an incoming OAuth email already belongs to a different user, the sign-in is blocked and the user is redirected to `/?error=AccountExistsWithDifferentProvider` with a clear message directing them to sign in with their original method and link from Account Preferences.

---

### ~~MEDIUM — Race condition in remove-login-method guard~~

**Fixed in:** `lib/actions/account.ts`

Both `removeAccount` and `removeEmail` now wrap the count check and the delete inside `db.$transaction`, making the guard and the mutation atomic.

---

### ~~MEDIUM — Ghost user orphaned during OAuth account-linking~~

**Fixed in:** `lib/auth.ts`

After pre-creating the `Account` row under the intended user, the callback now calls `db.user.deleteMany({ where: { id: user.id, accounts: { none: {} } } })` to clean up any orphaned ghost user Auth.js may have committed.

---

### ~~BUG — `emailVerified` not set on new Google registration~~

**Fixed in:** `lib/auth.ts`

Moved `emailVerified`, `googleId`, and `githubId` backfills from the `signIn` callback to `events.linkAccount`. The `linkAccount` event fires after both the user and account rows are committed, so `user.id` is always available — including for brand-new registrations where `user.id` is undefined in the `signIn` callback.

---

### ~~LOW — Email enumeration via error message~~

**Fixed in:** `lib/actions/account.ts`

`prepareEmailLink` now returns the same success value regardless of whether the email conflicts. No message is shown to the caller that distinguishes "email taken" from "email sent".

---

### ~~LOW — `AUTH_SECRET` used without null guard~~

**Fixed in:** `app/api/auth/verify-email-link/route.ts`, `lib/actions/account.ts`

Both modules now fail fast at load time: `if (!AUTH_SECRET) throw new Error('AUTH_SECRET env var is not set')`.

---

### ~~Perf — `Resend` client instantiated per call~~

**Fixed in:** `lib/actions/account.ts`

`new Resend(...)` moved to module scope.

---

### ~~Perf — Sequential DB queries in account-linking path~~

**Fixed in:** `lib/auth.ts`

`findUnique` for the intended user and `findFirst` for the existing account now run in parallel via `Promise.all`.

---

### ~~Bug — `signInWithEmail` silently swallows validation errors~~

**Fixed in:** `lib/actions/auth.ts`

Invalid email now calls `redirect('/?error=InvalidEmail')`, which is rendered as a visible error message on the landing page.

---

## Open

### ~~HIGH — GET endpoint mutates state (link prefetcher attack)~~

**Fixed in:** `app/api/auth/verify-email-link/route.ts`, `lib/actions/account.ts`, `app/verify-email/page.tsx`

The GET route now only validates the token and redirects to `/verify-email?token=...`. The DB writes (updating user email, deleting the pending record) moved into a `confirmEmailLink` server action, which is called by a form submit on the confirmation page. Link prefetchers can no longer consume the token.

---

### MEDIUM — Silent `catch {}` swallows all account-linking errors

**File:** `lib/auth.ts:108–110`

```ts
} catch {
  // cookies() unavailable outside request context — safe to ignore
}
```

The comment describes one specific edge case, but this `catch` wraps the *entire* account-linking block — including `db.account.create`, `db.user.update`, and `db.user.deleteMany`. Any Prisma error during account linking is silently dropped: the user proceeds as a new/ghost account with no error surfaced and nothing logged.

**Fix:** Only ignore the specific cookie error; log everything else:

```ts
} catch (err) {
  const msg = err instanceof Error ? err.message : String(err);
  if (!msg.includes('cookies') && !msg.includes('NEXT_COOKIES')) {
    console.error('[signIn] account-linking error:', err);
  }
}
```

---

### MEDIUM — TOCTOU race condition in account linking

**File:** `lib/auth.ts:56–80`

```ts
const existingAccount = await db.account.findFirst(...); // ← another request can create the account here
if (!existingAccount) {
  await db.account.create(...); // throws P2002, falls into silent catch above
}
```

Two concurrent OAuth callbacks for the same provider account produce a race: both `findFirst` calls return null, both proceed to `create`, one throws a unique constraint violation that is silently swallowed.

**Fix:** Replace `findFirst` + `create` with `upsert` (or catch `P2002` explicitly and treat it as a no-op):

```ts
await db.account.upsert({
  where: { provider_providerAccountId: { provider: account.provider, providerAccountId: account.providerAccountId } },
  create: { userId: addingFor, ... },
  update: {}, // already linked — no-op
});
```

---

### BUG — `PendingEmailLink.userId @unique` crashes on second-email attempt

**Files:** `prisma/schema.prisma:262`, `lib/actions/account.ts:100–107`

The `upsert` in `prepareEmailLink` is keyed on `{ email }`, but `userId` also has a `@unique` constraint. If a user has a pending link for `a@example.com` and submits `b@example.com` before the first expires:

1. `where: { email: 'b@example.com' }` → no record found → triggers `create`
2. `create: { userId: userId, email: 'b@example.com', ... }` → **P2002 unique constraint violation** on `userId`

The error is caught by the client's generic catch and shown as "Failed to send verification email."

**Fix:** Either change the upsert to be keyed on `userId` (replacing the pending email, not adding a second):

```ts
await db.pendingEmailLink.upsert({
  where: { userId: session.user.id },
  create: { userId: session.user.id, email: parsed.data, token, expiresAt },
  update: { email: parsed.data, token, expiresAt },
});
```

Or remove `@unique` from `userId` and enforce the one-pending-per-user rule in application code.

---

### LOW — Rate limit window too loose (60 emails/hour)

**File:** `lib/actions/account.ts:87–90`

```ts
if (existing && existing.expiresAt > new Date(Date.now() + 59 * 60 * 1000)) {
  return parsed.data; // sent less than 60s ago — skip resend
}
```

The check skips the send only if a token was issued within the last 60 seconds. An authenticated user can trigger ~60 outbound emails per hour to any address.

**Fix:** Widen the cooldown to 5 minutes:

```ts
if (existing && existing.expiresAt > new Date(Date.now() + 55 * 60 * 1000)) {
  return parsed.data; // sent within last 5 minutes — skip resend
}
```

---

### Cosmetic — `AccountAlreadyLinked` error not rendered on landing page

**Files:** `lib/auth.ts:125` (returns `'/account-preferences?error=AccountAlreadyLinked'`), `app/page.tsx`

The redirect target is `/account-preferences`, so this code path shouldn't land on the landing page. But if it ever does (e.g., a future refactor changes the redirect), the error param is silently ignored and the user sees no feedback.

---

## Summary

| Status | Severity | Issue |
|---|---|---|
| Fixed | HIGH | `allowDangerousEmailAccountLinking` — account takeover |
| Fixed | MEDIUM | Race condition in remove-login-method guard |
| Fixed | MEDIUM | Ghost user orphaned during OAuth account-linking |
| Fixed | Bug | `emailVerified` not set on new Google registration |
| Fixed | LOW | Email enumeration via error message |
| Fixed | LOW | `AUTH_SECRET` non-null assertion without guard |
| Fixed | Perf | `Resend` client instantiated per call |
| Fixed | Perf | Sequential DB queries in account-linking path |
| Fixed | Bug | Silent failure on invalid email in `signInWithEmail` |
| Fixed | HIGH | GET endpoint mutates state — link prefetcher invalidates tokens |
| **Open** | MEDIUM | Silent `catch {}` swallows all account-linking errors |
| **Open** | MEDIUM | TOCTOU race in account linking (`findFirst` + `create`) |
| **Open** | Bug | `userId @unique` + email-keyed upsert crashes on second email |
| **Open** | LOW | Rate limit window too loose (60 emails/hour) |
| **Open** | Cosmetic | `AccountAlreadyLinked` error not rendered on landing page |
