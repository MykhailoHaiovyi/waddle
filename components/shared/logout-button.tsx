'use client';

import { signOut } from 'next-auth/react';

import { Button } from '@/components/ui/button';

import { STORAGE_KEYS } from '@/lib/constants';

async function handleLogout() {
  try {
    if ('serviceWorker' in navigator) {
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
      ]);
      if (registration) {
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await fetch('/api/push-subscription', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: subscription.endpoint }),
          });
          await subscription.unsubscribe();
        }
      }
    }
  } catch {
    // SW cleanup is best-effort — don't block sign-out
  }

  localStorage.removeItem(STORAGE_KEYS.desktopNotifications);
  await signOut({ callbackUrl: '/' });
}

export function LogoutButton() {
  return (
    <Button
      variant="ghost"
      size="default"
      onClick={handleLogout}
      className="w-full justify-start gap-2.5 px-2.5 text-[0.8125rem] text-text-muted cursor-pointer hover:text-[#e4e4e8] hover:bg-surface2"
    >
      <span className="text-[0.9375rem]">⎋</span>
      Sign out
    </Button>
  );
}
