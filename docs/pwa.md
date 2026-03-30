# PWA (Progressive Web App) — Technical Design

## Overview

Making Waddle installable as a PWA enables:
- "Add to Home Screen" on iOS and Android
- Fullscreen launch without browser UI
- Web Push notifications on iOS 16.4+ (requires PWA install)
- Install banner on Android Chrome (automatic)

The Service Worker is already in place (`public/sw.js`) from push notifications — PWA only requires a manifest file and meta tags.

---

## Requirements

Two things are needed for a browser to offer "Add to Home Screen":

1. **Web App Manifest** — `public/manifest.json`
2. **Service Worker** — already exists at `public/sw.js`

---

## Files to create or modify

| File | Action | Notes |
|------|--------|-------|
| `public/manifest.json` | Create | App metadata, icons, display mode |
| `public/icons/icon-192.png` | Create | 192×192 app icon |
| `public/icons/icon-512.png` | Create | 512×512 app icon |
| `public/icons/icon-180.png` | Create | 180×180 Apple touch icon (optional but recommended) |
| `app/layout.tsx` | Modify | Add `<link rel="manifest">` + meta tags |

---

## Implementation

### 1. Web App Manifest (`public/manifest.json`)

```json
{
  "name": "Waddle",
  "short_name": "Waddle",
  "description": "Coding accountability partner matching",
  "start_url": "/dashboard",
  "display": "standalone",
  "background_color": "#0c0c0c",
  "theme_color": "#6ecec8",
  "icons": [
    {
      "src": "/icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any maskable"
    },
    {
      "src": "/icons/icon-180.png",
      "sizes": "180x180",
      "type": "image/png"
    }
  ]
}
```

Key fields:
- `"display": "standalone"` — opens without browser UI (address bar, tabs)
- `"start_url": "/dashboard"` — where the app opens when launched from home screen
- `"theme_color"` — controls the browser toolbar color on Android and the status bar tint
- `"purpose": "any maskable"` on the 512px icon — Android uses this to apply the adaptive icon mask

---

### 2. Meta tags in `app/layout.tsx`

Add inside `<head>` via Next.js metadata or directly in the root layout:

```tsx
export const metadata: Metadata = {
  // existing metadata...
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Waddle',
  },
  themeColor: '#6ecec8',
};
```

Or as raw tags if metadata API doesn't cover a case:
```tsx
<link rel="apple-touch-icon" href="/icons/icon-180.png" />
```

---

### 3. Icons

Generate from the duck logo SVG at three sizes:
- `192×192` — Android home screen
- `512×512` — Android splash screen + maskable
- `180×180` — iOS home screen (Apple touch icon)

Use a tool like [PWA Asset Generator](https://github.com/elegantapp/pwa-asset-generator) or Figma export.

---

## How "Add to Home Screen" works per platform

### Android (Chrome)
- Chrome automatically shows an install banner if manifest + SW are present and the user has visited the site twice
- Or: three-dot menu → "Add to Home Screen"
- Opens in `standalone` mode — no browser UI

### iOS (Safari 16.4+)
- Share button (box with arrow) → "Add to Home Screen"
- Must use Safari — Chrome on iOS does not support PWA install
- Web Push only works after the app is installed (Apple restriction)
- Opens in `standalone` mode

### Desktop (Chrome/Edge)
- Install icon appears in the address bar automatically
- Creates a standalone app window

---

## What changes after install

| Feature | Browser tab | Installed PWA |
|---|---|---|
| Browser UI visible | Yes | No — fullscreen |
| Appears in app drawer | No | Yes |
| Web Push on iOS | No | Yes (16.4+) |
| Splash screen on launch | No | Yes (uses icon + background_color) |
| `window.matchMedia('(display-mode: standalone)')` | false | true — can use this to detect install |

---

## Service Worker updates

The browser handles SW updates automatically — no manual versioning needed. Every time the user opens the app, the browser fetches `/sw.js` in the background and byte-compares it to the installed version. If anything changed, it triggers an update.

### Default behavior (without skipWaiting)

```
New SW detected → installs in background
        ↓
Waits for the app window to be closed
        ↓
Next open → new SW activates
```

For PWA users this is a one-session lag — closing the standalone app window is enough. This is less of a concern than in a regular browser where multiple tabs could delay activation indefinitely.

### Recommended: add skipWaiting

Add to `public/sw.js` to activate immediately without waiting for the window to close:

```js
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim()); // take control of the open window immediately
});
```

With these two lines the update applies as soon as the new SW is detected — even if the user has the app open. For Waddle this is safe: there's only one PWA window and no risk of two tabs running different versions simultaneously.

---

## Relationship to push notifications

The Service Worker registered in `hooks/use-push-subscription.ts` (`/sw.js`) also satisfies the PWA requirement for a Service Worker — no second SW needed. Both features share the same file.

On iOS specifically: Web Push **requires** PWA install. The `usePushSubscription` hook already guards with `Notification.permission === 'granted'`, which iOS only allows after the user has installed the app and granted permission from the PWA context.

### Install hint for mobile users

Mobile users (iOS and Android) who haven't installed the PWA should see a hint prompting them to add Waddle to their Home Screen. This is especially important for iOS users where push notifications require PWA install.

**Placement:** dismissible banner on the dashboard. Shown once to mobile non-PWA users, dismissed state stored in `localStorage` so it doesn't reappear.

**Detection:**
```ts
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isAndroid = /android/i.test(navigator.userAgent);
const isMobile = isIos || isAndroid;
const isPwa = window.matchMedia('(display-mode: standalone)').matches;
const showHint = isMobile && !isPwa;
```

**Behavior:**
- Show on dashboard for `isMobile && !isPwa`
- Dismissed via a close button → `localStorage.setItem(STORAGE_KEYS.pwaHintDismissed, 'true')`
- Never show again once dismissed
- iOS hint: "Add Waddle to your Home Screen — tap Share → Add to Home Screen"
- Android hint: "Add Waddle to your Home Screen for the best experience"

Add `pwaHintDismissed` to `STORAGE_KEYS` in `lib/constants.ts`.

**Files to create or modify:**
- `lib/constants.ts` — add `pwaHintDismissed` to `STORAGE_KEYS`
- `components/dashboard/install-hint.tsx` — create dismissible banner component
- `app/(app)/dashboard/page.tsx` — render `<InstallHint />` at the top

---

### Desktop notifications toggle — iOS handling

Web Push does not work on iOS outside of a PWA context. The toggle in `components/profile/notification-preferences.tsx` should reflect this:

```ts
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isPwa = window.matchMedia('(display-mode: standalone)').matches;
const isIosNonPwa = isIos && !isPwa;
```

| Scenario | Toggle behavior |
|---|---|
| iOS, not installed as PWA, **before PWA is implemented** | Hide the toggle entirely — no point showing a feature that can't work |
| iOS, not installed as PWA, **after PWA is implemented** | Disable toggle + hint: "Add Waddle to your Home Screen to enable desktop notifications" |
| iOS PWA (installed) | Show normally — works like any other platform |
| Android / Desktop | Show normally |

**Current state (no PWA yet):** hide the toggle for `isIosNonPwa` users.
**After PWA is implemented:** change to disabled + hint so users know what to do.
