# Push Notifications & PWA — Code Review

Branch: `feature/notification-emails` (local commits: `add pwa`, `add pwa install prompt`)
Reviewed: 2026-03-30

---

## Bugs

### 1. Interval runs indefinitely after countdown — `delete-account-dialog.tsx:35`

The PR removed `clearInterval(id)` from inside the `setCountdown` updater. The `useEffect` cleanup (`return () => clearInterval(id)`) only fires when the dialog closes or component unmounts — not when countdown reaches 0. While the user sits on the open dialog after the countdown finishes, the interval fires every second calling `setCountdown(() => 0)`.

**Fix:** restore self-stopping behaviour:

```ts
setCountdown((prev) => {
  if (prev === null || prev <= 1) {
    clearInterval(id);
    return 0;
  }
  return prev - 1;
});
```

### 2. Install hint shows on every page — `app/(app)/layout.tsx:43-45`

`InstallHint` and `NotificationPrompt` were moved into the root app layout, so they render above content on every route (matches, partner, sessions, profile, achievements). The banners are purely client-side and collapse to `null` once dismissed, but on first load for a PWA user every page flashes a layout shift.

The components belong on the dashboard only. Move them back to `components/dashboard/dashboard-client.tsx` or at minimum lazy-render them below the fold.

### 3. Desktop non-Chrome users see an un-actionable install banner — `install-hint.tsx:25`

The original code gated the hint on `isMobile` (iOS or Android). That guard was removed, so all non-PWA visitors now see the hint — including Firefox/Safari desktop users where `BeforeInstallPromptEvent` is never fired. `canInstall` stays false, so no Install button renders, leaving a message with no call to action.

**Fix:** restore the mobile guard or only show for non-iOS users when `canInstall` is true:

```ts
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
const canShowHint = ios || canInstall; // iOS gets manual instructions; others need prompt
if (!isPwa && canShowHint) { setIsIos(ios); setVisible(true); }
```

---

## Security

### 4. Subscription endpoint takeover — `app/api/push-subscription/route.ts:32`

The `upsert` update clause unconditionally reassigns ownership of any endpoint to the requesting user:

```ts
update: { userId: session.user.id },
```

If an attacker knows another user's push endpoint URL they can redirect that user's notifications to themselves. Endpoint URLs are long random strings so exploitation is unlikely, but the intent is wrong. The update should only refresh the keys, never change `userId`:

```ts
update: { p256dh: keys.p256dh, auth: keys.auth }, // never reassign userId
```

### 5. VAPID init with `!` assertions — `lib/web-push.ts:7-11`

```ts
webpush.setVapidDetails(
  process.env.VAPID_EMAIL!,
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!,
);
```

Missing env vars pass `undefined` silently; `web-push` initialises without error and throws cryptic failures only at first send. Add an explicit guard:

```ts
const { VAPID_EMAIL, NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env;
if (!VAPID_EMAIL || !NEXT_PUBLIC_VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
  throw new Error('Missing VAPID env vars — check .env.example');
}
webpush.setVapidDetails(VAPID_EMAIL, NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
```

### 6. Stale subscriptions accumulate on 404 — `lib/web-push.ts:37`

Only HTTP 410 ("Gone") triggers cleanup. Firefox and some Safari variants return `404` for expired subscriptions. Those rows accumulate indefinitely and are hit on every future notification send.

```ts
if (statusCode === 410 || statusCode === 404) {
  await db.pushSubscription.deleteMany({ where: { endpoint: subscription.endpoint } });
}
```

---

## Performance / Reliability

### 7. Push sends block the calling server action — `lib/notifications.ts:16`

`createNotification()` is called inline from server actions (partner requests, session logs, etc.). It now awaits `findMany` + `Promise.allSettled` of HTTP push calls. Push service round-trips can add 100–500 ms to every user-visible action.

**Fix — fire-and-forget:**

```ts
void db.pushSubscription
  .findMany({ where: { userId } })
  .then((subs) =>
    Promise.allSettled(subs.map((sub) => sendPushNotification(sub, payload))),
  );
```

### 8. `serviceWorker.ready` can hang indefinitely — `logout-button.tsx`, `delete-account-dialog.tsx`

`navigator.serviceWorker.ready` never rejects; if the SW is stuck the logout/delete flow freezes silently with no feedback. Add a timeout and treat SW cleanup as best-effort:

```ts
async function getReadyRegistration() {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
  ]);
}
const registration = await getReadyRegistration();
if (registration) {
  const sub = await registration.pushManager.getSubscription();
  if (sub) await sub.unsubscribe();
}
```

### 9. Effect re-registers listeners on every prompt change — `hooks/use-pwa-install.ts:30`

The `useEffect` that registers `beforeinstallprompt` / `appinstalled` listeners declares `[prompt]` as its dependency. Neither handler closes over `prompt`, so the dependency is spurious. Every time `setPrompt` is called the listeners are torn down and re-added, and the sync check `if (_cached && !prompt) setPrompt(_cached)` triggers an extra render cycle on first mount when a cached prompt exists.

**Fix:** split into two effects:

```ts
// sync _cached once on mount
useEffect(() => {
  if (_cached && !prompt) setPrompt(_cached);
}, []); // eslint-disable-line react-hooks/exhaustive-deps

// register listeners once
useEffect(() => {
  window.addEventListener('beforeinstallprompt', onBeforeInstall);
  window.addEventListener('appinstalled', onInstalled);
  return () => {
    window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    window.removeEventListener('appinstalled', onInstalled);
  };
}, []); // stable handlers via useCallback or defined outside
```

### 10. `Notification.requestPermission()` without user gesture — `hooks/use-push-subscription.ts:55`

The second `useEffect` silently calls `requestPermission()` whenever a logged-in user opens the app as an installed PWA with `default` permission — with no user gesture. Chrome on Android currently allows this from PWA context, but the Permissions API spec and future browser versions increasingly require user activation. If the call is ignored, the user is never prompted and push stays silently disabled.

The `NotificationPrompt` component already handles this case correctly with a button click. The auto-request in the hook is redundant and fragile — consider removing it.

---

## Summary

| # | Severity | File | Issue |
|---|---|---|---|
| 1 | Bug | `delete-account-dialog.tsx:35` | `clearInterval` removed; interval fires uselessly after countdown hits 0 | - fixed
| 2 | Bug | `app/(app)/layout.tsx:43` | Install/notification banners injected into every page via root layout | - fixed
| 3 | Bug | `install-hint.tsx:25` | Mobile guard removed; desktop non-Chrome users see un-actionable banner | - fixed
| 4 | Low security | `push-subscription/route.ts:32` | Upsert reassigns endpoint `userId` to any authenticated caller | - fixed
| 5 | Low security | `lib/web-push.ts:7` | VAPID `!` assertions — missing env vars fail cryptically at send time | - fixed
| 6 | Low security | `lib/web-push.ts:37` | Only 410 cleaned up; 404 stale subscriptions accumulate | - fixed
| 7 | Performance | `lib/notifications.ts:16` | Push sends block the server action response path | - fixed
| 8 | Reliability | `logout-button.tsx`, `delete-account-dialog.tsx` | `serviceWorker.ready` can hang indefinitely | - fixed
| 9 | Performance | `use-pwa-install.ts:30` | Spurious `[prompt]` dep re-registers event listeners on every prompt change | - fixed
| 10 | Reliability | `use-push-subscription.ts:55` | `requestPermission()` called without user gesture — silently ignored in stricter browsers | - fixed
