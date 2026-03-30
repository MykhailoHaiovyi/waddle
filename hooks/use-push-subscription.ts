'use client';

import { useEffect } from 'react';

import { useSession } from 'next-auth/react';

import { STORAGE_KEYS } from '@/lib/constants';

// Private — only used by usePushSubscription
async function registerPushSubscription(): Promise<void> {
  try {
    await navigator.serviceWorker.register('/sw.js');
    const registration = await navigator.serviceWorker.ready;

    const existing = await registration.pushManager.getSubscription();
    if (existing) return;

    const sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    });

    const { endpoint, keys } = sub.toJSON();
    await fetch('/api/push-subscription', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint, keys }),
    });
  } catch (err) {
    console.error('[push]', err);
  }
}

export function usePushSubscription() {
  const { data: session } = useSession();

  // Register if permission already granted and user opted in
  useEffect(() => {
    if (!session?.user?.id) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    if (Notification.permission !== 'granted') return;
    if (localStorage.getItem(STORAGE_KEYS.desktopNotifications) !== 'true')
      return;

    registerPushSubscription();
  }, [session?.user?.id]);

  // Auto-request permission when running as installed PWA
  useEffect(() => {
    if (!session?.user?.id) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    if (Notification.permission !== 'default') return;
    if (!window.matchMedia('(display-mode: standalone)').matches) return;

    Notification.requestPermission().then((permission) => {
      if (permission !== 'granted') return;
      localStorage.setItem(STORAGE_KEYS.desktopNotifications, 'true');
      registerPushSubscription();
    });
  }, [session?.user?.id]);

  return { register: registerPushSubscription };
}
