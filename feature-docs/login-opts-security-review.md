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

## Open

### LOW — Email enumeration via error message

**File:** `lib/actions/account.ts:100`

`prepareEmailLink` throws `'That email is already in use'`, which is caught in `AddEmailDialog` and shown verbatim in a toast. An authenticated user can probe which emails are registered.

**Fix:** Return the same success response regardless of whether the conflict exists — silently skip sending if there's a conflict, or send to the address but do nothing server-side:

```ts
const conflict = await db.user.findFirst({ ... });
if (conflict) return parsed.data; // neutral — don't reveal the conflict
```

---

### LOW — No rate limiting on `prepareEmailLink`

**File:** `lib/actions/account.ts:88`

An authenticated user can trigger unlimited outbound emails to any address with no throttle.

**Fix:** Check `expiresAt` of any existing `PendingEmailLink` before issuing a new token. If one was created within the last 60 seconds, skip the send:

```ts
const existing = await db.pendingEmailLink.findUnique({ where: { email: parsed.data } });
if (existing && existing.expiresAt > new Date(Date.now() + 59 * 60 * 1000)) {
  return parsed.data; // too soon — silently skip
}
```

---

### LOW — `AUTH_SECRET` used without null guard

**Files:** `app/api/auth/verify-email-link/route.ts:7`, `lib/actions/account.ts:14`

`createHmac('sha256', process.env.AUTH_SECRET!)` — if `AUTH_SECRET` is missing at runtime, Node throws an uncaught error. Fail fast at module load time instead:

```ts
const AUTH_SECRET = process.env.AUTH_SECRET;
if (!AUTH_SECRET) throw new Error('AUTH_SECRET env var is not set');

function signToken(raw: string): string {
  return createHmac('sha256', AUTH_SECRET).update(raw).digest('hex');
}
```

---

### Perf — `Resend` client instantiated per call

**File:** `lib/actions/account.ts:113`

`new Resend(process.env.AUTH_RESEND_KEY)` is inside `prepareEmailLink`, creating a new HTTP client on every call. Move to module scope:

```ts
const resend = new Resend(process.env.AUTH_RESEND_KEY);

export async function prepareEmailLink(email: string) { ... }
```

---

### Perf — Sequential DB queries in account-linking path

**File:** `lib/auth.ts` — `signIn` callback, `addingFor` block

`findUnique` for the intended user and `findFirst` for the existing account run sequentially. Both are independent:

```ts
const [addingForExists, existingAccount] = await Promise.all([
  db.user.findUnique({ where: { id: addingFor }, select: { id: true } }),
  db.account.findFirst({
    where: { provider: account.provider, providerAccountId: account.providerAccountId },
    select: { userId: true },
  }),
]);
```

---

### Bug — `signInWithEmail` silently swallows validation errors

**File:** `lib/actions/auth.ts:16–18`

```ts
const parsed = z.string().email().safeParse(formData.get('email'));
if (!parsed.success) return; // silent no-op
```

Browser validation catches most cases, but a server-side failure gives the user no feedback. Return an error object or throw so the caller can surface a message.

---

## Summary

| Status | Severity | Issue |
|---|---|---|
| Fixed | HIGH | `allowDangerousEmailAccountLinking` — account takeover |
| Fixed | MEDIUM | Race condition in remove-login-method guard |
| Fixed | MEDIUM | Ghost user orphaned during OAuth account-linking |
| Fixed | Bug | `emailVerified` not set on new Google registration |
| **Open** | LOW | Email enumeration via error message |
| **Open** | LOW | No rate limit on `prepareEmailLink` |
| **Open** | LOW | `AUTH_SECRET` non-null assertion without guard |
| **Open** | Perf | `Resend` client instantiated per call |
| **Open** | Perf | Sequential DB queries in account-linking path |
| **Open** | Bug | Silent failure on invalid email in `signInWithEmail` |
