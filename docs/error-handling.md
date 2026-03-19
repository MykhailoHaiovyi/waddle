# Error Handling — Technical Plan

## Overview

Server actions return result objects (`{ success: true }` or `{ error: string }`) instead of throwing. Currently many client components ignore the error branch entirely, producing silent failures. This plan adds:

1. Typed error codes on `sendPartnerRequest` so the UI can branch on reason.
2. `sonner` toasts as the single consistent surface for all action errors.
3. Try-catch wrappers where missing so network/runtime failures are also caught.
4. A capacity banner on the dashboard when the viewer is at max partners.

---

## 1. Toast library

Install via shadcn CLI (adds `components/ui/sonner.tsx` and the `sonner` peer dep):

```bash
npx shadcn@latest add sonner
```

Add `<Toaster />` to `app/(app)/layout.tsx` only — toasts are in-app only, not on the landing page.

```tsx
// app/(app)/layout.tsx
import { Toaster } from '@/components/ui/sonner';

// inside JSX, before closing body tag:
<Toaster />
```

Usage in components: `import { toast } from 'sonner'` then `toast.error(message)` / `toast.success(message)`.

---

## 2. Typed error codes — `types/index.ts`

Add a union type used by both the server action return type and client-side branches:

```ts
export type PartnerRequestErrorCode =
  | 'SENDER_AT_MAX_PARTNERS'
  | 'RECEIVER_AT_MAX_PARTNERS'
  | 'UNAUTHORIZED'
  | 'SELF_REQUEST'
  | 'UNKNOWN';
```

---

## 3. Server action fixes

### 3a. `lib/actions/partner-request.ts`

**Problem:** `createPartnerRequest` throws plain `Error` objects with user-readable messages. The `sendPartnerRequest` wrapper catches everything and always returns the same generic string, discarding the specific reason.

**Fix:** Add an internal typed error class, throw it in the two capacity checks, forward `code` through the catch block.

```ts
// internal to the file
class PartnerRequestError extends Error {
  constructor(
    message: string,
    public readonly code: PartnerRequestErrorCode,
  ) {
    super(message);
  }
}
```

Replace plain throws in `createPartnerRequest`:

```ts
// before
throw new Error('You already have the maximum number of active partners');
throw new Error('This user already has the maximum number of active partners');

// after
throw new PartnerRequestError(
  'You have reached the maximum number of active partners.',
  'SENDER_AT_MAX_PARTNERS',
);
throw new PartnerRequestError(
  'This user has reached the maximum number of active partners.',
  'RECEIVER_AT_MAX_PARTNERS',
);
```

Fix `sendPartnerRequest` early returns and catch:

```ts
export async function sendPartnerRequest(receiverId: string) {
  const session = await auth();

  if (!session?.user?.id) {
    return { error: 'Unauthorized', code: 'UNAUTHORIZED' as const };
  }
  if (session.user.id === receiverId) {
    return { error: 'Cannot send a request to yourself', code: 'SELF_REQUEST' as const };
  }

  try {
    return await createPartnerRequest(session.user.id, receiverId);
  } catch (err) {
    if (err instanceof PartnerRequestError) {
      return { error: err.message, code: err.code };
    }
    return { error: 'Failed to send partner request', code: 'UNKNOWN' as const };
  }
}
```

Apply the same catch fix to `simulateIncomingRequest`.

### 3b. `lib/actions/partnerships.ts`

**Problem:** The raw internal string `'Partnership limit reached'` is re-thrown and returned as `result.error`, leaking a dev-facing message.

**Fix:** Map it explicitly before returning:

```ts
// before
const message = err instanceof Error ? err.message : 'Failed to accept request';
return { error: message };

// after
if (err instanceof Error && err.message === 'Partnership limit reached') {
  return { error: 'One of you has reached the maximum number of active partners.' };
}
return { error: 'Failed to accept request' };
```

---

## 4. Component fixes

### 4a. `components/matches/discover-browser.tsx`

**Problem:** `sendPartnerRequest` result is never checked. `simulateIncomingRequest` result is also never checked.

**Fix:** Check `'error' in result` after each call, show `toast.error`. For `SENDER_AT_MAX_PARTNERS` also invalidate the dashboard so stat cards refresh:

```ts
// sendPartnerRequest path
const result = await sendPartnerRequest(id);
if ('error' in result) {
  toast.error(result.error);
  if (result.code === 'SENDER_AT_MAX_PARTNERS') {
    await invalidate.dashboard();
  }
  setConnectingId(null);
  return;
}

// simulateIncomingRequest path
const result = await simulateIncomingRequest(senderId);
if ('error' in result) {
  toast.error(result.error);
  return;
}
```

### 4b. `components/matches/incoming-requests.tsx`

**Problem:** `if ('error' in result) return;` — silent return with no user feedback.

**Fix:**

```ts
// before
if ('error' in result) return;

// after
if ('error' in result) {
  toast.error(result.error ?? 'Failed to respond to request');
  return;
}
```

Apply to both the accept and decline paths.

### 4c. `components/partners/partner-card.tsx`

**Problem:** `endPartnership` failure is silently ignored — only success path invalidates.

**Fix:** Wrap the action call and check the result:

```ts
const result = await endPartnership(partnershipId);
if ('error' in result) {
  toast.error(result.error ?? 'Failed to end partnership');
  return;
}
await invalidate.partners();
```

### 4d. `components/profile/delete-account-dialog.tsx`

**Problem:** On failure `setDeleting(false)` runs and the dialog closes — user has no idea the deletion failed.

**Fix:**

```ts
if ('error' in result) {
  toast.error(result.error ?? 'Failed to delete account');
  setDeleting(false);
  return;
}
```

### 4e. `components/dashboard/suggested-matches.tsx`

**Problem:** `useMutation.onSuccess` fires even when the resolved value is `{ error: '...' }` because the server action never throws. Errors are silently swallowed.

**Fix:** Check the result at the top of `onSuccess`:

```ts
onSuccess: async (result) => {
  if ('error' in result) {
    toast.error(result.error ?? 'Failed to send request');
    return;
  }
  await Promise.all([
    invalidate.matches(),
    invalidate.requests(),
    invalidate.dashboard(),
    ...('autoMatched' in result && result.autoMatched ? [invalidate.partners()] : []),
  ]);
},
```

### 4f. `components/sessions/log-session-form.tsx` and `components/sessions/log-session-modal.tsx`

**Problem:** No try-catch — a network error during form submission would throw uncaught.

**Fix:** Wrap the action call in try-catch and show `toast.error` for both caught exceptions and error-shaped responses:

```ts
try {
  const result = await logSession(data);
  if ('error' in result) {
    toast.error(result.error ?? 'Failed to log session');
    return;
  }
  // success path
} catch {
  toast.error('Failed to log session. Please try again.');
}
```

### 4g. `components/profile/profile-form.tsx`

**Problem:** No try-catch around `updateProfile`.

**Fix:** Same pattern as 4f — wrap in try-catch, `toast.error` for both branches.

---

## 5. Dashboard capacity banner

### 5a. `components/dashboard/suggested-matches.tsx`

Add a `viewerAtCapacity: boolean` prop. When true, replace the match list with a banner:

```tsx
type SuggestedMatchesProps = {
  matches: Match[];
  viewerAtCapacity: boolean;
};

// inside render:
{viewerAtCapacity ? (
  <div className="rounded-lg border border-border bg-surface p-6 text-center text-sm text-text-muted">
    You've reached your partner limit.{' '}
    <Link href="/partner" className="text-teal hover:text-teal-hover">
      View your partners
    </Link>
    .
  </div>
) : matches.length === 0 ? (
  // existing empty state
) : (
  // existing match list
)}
```

### 5b. `components/dashboard/dashboard-client.tsx`

`stats.data` already contains `activePartners` and `maxPartners`. Compute and pass down:

```ts
const viewerAtCapacity = s.activePartners >= s.maxPartners;

// in JSX:
<SuggestedMatches
  matches={suggested.data ?? []}
  viewerAtCapacity={viewerAtCapacity}
/>
```

---

## 6. Implementation order

| # | File | Type |
|---|------|------|
| 1 | Install sonner | Command |
| 2 | `app/(app)/layout.tsx` | Add `<Toaster />` |
| 3 | `types/index.ts` | Add `PartnerRequestErrorCode` |
| 4 | `lib/actions/partner-request.ts` | Typed errors + code propagation |
| 5 | `lib/actions/partnerships.ts` | User-friendly error message |
| 6 | `components/matches/discover-browser.tsx` | Toast on `sendPartnerRequest` + simulate errors |
| 7 | `components/matches/incoming-requests.tsx` | Toast on accept/decline errors |
| 8 | `components/partners/partner-card.tsx` | Toast on `endPartnership` error |
| 9 | `components/profile/delete-account-dialog.tsx` | Toast on delete error |
| 10 | `components/dashboard/suggested-matches.tsx` | Fix `onSuccess` + capacity banner prop |
| 11 | `components/dashboard/dashboard-client.tsx` | Compute + pass `viewerAtCapacity` |
| 12 | `components/sessions/log-session-form.tsx` | Try-catch + toast |
| 13 | `components/sessions/log-session-modal.tsx` | Try-catch + toast |
| 14 | `components/profile/profile-form.tsx` | Try-catch + toast |

---

## 7. What is NOT changed

- `getMatches()` does not return `[]` when the viewer is at capacity — the `/matches` page is a browsing experience and should still show candidates even if the user cannot connect. The gate is UI-only (capacity banner on dashboard, disabled buttons on the matches page — handled separately).
- No optimistic UI rollbacks — the current pattern is to invalidate queries on success only, which is correct and remains unchanged.
- Inline form errors (`setError('root', ...)`) are kept alongside toasts for form-level validation errors where the user needs to see the error near the submit button.
