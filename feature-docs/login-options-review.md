# Login Options — Code Review Findings

Branch: `feature/login-opts` · Reviewed against `origin/main`

---

## Bugs

### 1. `isOnly` ignores email auth — users with email can't remove their OAuth account

**File:** `components/profile/login-methods-section.tsx:43`

```ts
const isOnly = (data?.accounts ?? []).length === 1;
```

`getLinkedAccounts` returns both `accounts` (OAuth Account records) and `hasEmail` (whether `user.email` is set, indicating the user can sign in via Resend magic link). However, `hasEmail` is never consumed by the component.

**Impact:** A user who has exactly one OAuth account AND a verified email address cannot remove that OAuth account. The Remove button is disabled even though they have a valid fallback login method. Conversely, if `hasEmail` were the *only* login method, the current logic (`accounts.length === 1`) would be `false` (zero accounts), so `isOnly` wouldn't trigger at all — which is correct by accident, not by design.

**Fix:**

```ts
const isOnly = (data?.accounts ?? []).length <= 1 && !data?.hasEmail;
```

---

### 2. Resend provider row is always "not connected" and its Add action is broken

**Files:** `components/profile/provider-icon.tsx:3`, `components/profile/login-method-row.tsx:30`, `lib/actions/account.ts:44`

`ALL_PROVIDERS` includes `'resend'`, and `LoginMethodsSection` builds `accountByProvider` from the `Account` table:

```ts
const accountByProvider = Object.fromEntries(
  (data?.accounts ?? []).map((a) => [a.provider, a.id]),
);
```

Auth.js email providers (including Resend) **do not create `Account` records**. They authenticate via `VerificationToken` only. As a result:

- `accountByProvider['resend']` is always `undefined`
- The row always renders in "not connected" state regardless of whether the user signed up via email
- Clicking **Add** calls `addLoginMethod('resend')`, which calls `signIn('resend', { redirectTo: '/account-preferences' })` — but the Resend provider requires an email address to send the magic link to. Without one, this silently fails or redirects back to the sign-in page

The `hasEmail` field returned from `getLinkedAccounts` was clearly designed to drive the Resend row's connected state, but was never wired up.

**Fix:** The Resend row needs separate handling — derive its connected state from `data?.hasEmail` rather than from `accountByProvider`, and disable the Add button (or show a different flow) since adding email auth requires the user to actually sign in with their email, not a one-click OAuth redirect.

---

### 3. No error handling on `handleRemove` and `handleAdd`

**File:** `components/profile/login-method-row.tsx:26–31`

```ts
const handleRemove = async () => {
  if (!accountId) return;
  await removeAccount(accountId);
  await invalidate.linkedAccounts();
};

const handleAdd = async () => {
  await addLoginMethod(provider);
};
```

Neither handler has a try/catch. Failure scenarios that can realistically occur:

- `removeAccount` throws Prisma `P2025` (record not found) if the account was already deleted (e.g. from another tab or concurrent request)
- `removeAccount` throws if the session has expired between page load and button click
- `addLoginMethod` throws if `signIn()` encounters an OAuth configuration error

In all these cases the UI gives no feedback and the user is left in an inconsistent visual state.

**Fix:** Wrap both in try/catch and surface failures via `toast.error(...)`.

---

## Security

### 4. `add-account-for` cookie missing `secure` flag

**File:** `lib/actions/account.ts:42–48`

```ts
cookieStore.set('add-account-for', session.user.id, {
  httpOnly: true,
  path: '/',
  maxAge: 60 * 10,
  sameSite: 'lax',
});
```

The `secure` attribute is absent. In production, this cookie can be transmitted over plain HTTP connections (e.g. on mixed-content pages, redirect chains, or misconfigured proxies), exposing the user ID in cleartext.

The sensitivity here is higher than a typical preference cookie: this value is read in the `signIn` callback to decide which existing user an incoming OAuth account should be linked to. If an attacker can observe or forge this cookie value and trick a victim into completing an OAuth flow, they can link a provider account they control to the victim's Waddle account and gain persistent access.

**Fix:**

```ts
cookieStore.set('add-account-for', session.user.id, {
  httpOnly: true,
  path: '/',
  maxAge: 60 * 10,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
});
```

---

### 5. No server-side email validation in `signInWithEmail`

**File:** `lib/actions/auth.ts:14–16`

```ts
export async function signInWithEmail(formData: FormData) {
  const email = formData.get('email') as string;
  await signIn('resend', { email, redirectTo: '/dashboard' });
}
```

The form has `type="email"` and `required`, but these are client-side constraints only and can be bypassed by calling the server action directly (e.g. via `fetch`, `curl`, or browser DevTools). A malformed or empty string is passed directly to the Resend provider, which may result in unhandled errors or unexpected behavior.

**Fix:** Validate with Zod before calling `signIn`:

```ts
import { z } from 'zod';

const emailSchema = z.string().email();

export async function signInWithEmail(formData: FormData) {
  const parsed = emailSchema.safeParse(formData.get('email'));
  if (!parsed.success) return; // or throw a typed error
  await signIn('resend', { email: parsed.data, redirectTo: '/dashboard' });
}
```

---

## Performance

### 6. `useLinkedAccounts` has no `staleTime`

**File:** `hooks/use-linked-accounts.ts`

```ts
return useQuery({
  queryKey: linkedAccountsQueryKey,
  queryFn: getLinkedAccounts,
});
```

Without `staleTime`, TanStack Query treats cached data as immediately stale and re-fetches on every window focus event and component remount. Linked account data changes only when the user explicitly adds or removes an account (which already calls `invalidate.linkedAccounts()`). The background refetches on focus are unnecessary work.

**Fix:**

```ts
return useQuery({
  queryKey: linkedAccountsQueryKey,
  queryFn: getLinkedAccounts,
  staleTime: 5 * 60 * 1000, // 5 minutes
});
```

---

## Summary

| # | Severity | File | Issue |
|---|----------|------|-------|
| 1 | Bug | `components/profile/login-methods-section.tsx:43` | `isOnly` ignores `hasEmail` — OAuth remove incorrectly blocked |
| 2 | Bug | `components/profile/provider-icon.tsx` + `login-method-row.tsx` | Resend row always "not connected"; Add action broken |
| 3 | Bug | `components/profile/login-method-row.tsx:26–31` | No error handling on remove/add — failures are silent |
| 4 | Security | `lib/actions/account.ts:42` | `add-account-for` cookie missing `secure` flag |
| 5 | Security | `lib/actions/auth.ts:14` | No server-side email validation before calling `signIn` |
| 6 | Perf | `hooks/use-linked-accounts.ts` | No `staleTime` — unnecessary refetches on window focus |
