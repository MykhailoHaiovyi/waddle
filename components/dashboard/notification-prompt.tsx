'use client';

import { useEffect, useState } from 'react';

import { Bell, X } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { usePushSubscription } from '@/hooks/ui/use-push-subscription';

import { STORAGE_KEYS } from '@/lib/constants';

export function NotificationPrompt() {
  const [visible, setVisible] = useState(false);
  const { register } = usePushSubscription();

  useEffect(() => {
    if (!('Notification' in window) || !('PushManager' in window)) return;
    if (Notification.permission === 'denied') return;
    if (!window.matchMedia('(display-mode: standalone)').matches) return;
    if (localStorage.getItem(STORAGE_KEYS.pwaNotificationsDismissed) === 'true')
      return;

    const notificationsOn =
      Notification.permission === 'granted' &&
      localStorage.getItem(STORAGE_KEYS.desktopNotifications) === 'true';
    if (notificationsOn) return;

    setVisible(true);
  }, []);

  async function handleEnable() {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      localStorage.setItem(STORAGE_KEYS.desktopNotifications, 'true');
      register();
    }
    setVisible(false);
  }

  function dismiss() {
    localStorage.setItem(STORAGE_KEYS.pwaNotificationsDismissed, 'true');
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-teal-border bg-teal-bg px-4 py-3">
      <div className="flex items-center gap-3">
        <Bell size={16} className="shrink-0 text-teal" />
        <p className="text-sm">
          Enable notifications to get partner updates instantly
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button size="sm" onClick={handleEnable}>
          Enable
        </Button>
        <button
          type="button"
          onClick={dismiss}
          className="text-text-muted hover:text-foreground"
          aria-label="Dismiss"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
