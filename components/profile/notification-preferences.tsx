'use client';

import { useState, useTransition } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { Switch } from '@/components/ui/switch';

import { profileQueryKey, useProfile } from '@/hooks/use-profile';
import { usePushSubscription } from '@/hooks/use-push-subscription';

import { updateEmailNotifications } from '@/lib/actions/profile';
import { STORAGE_KEYS } from '@/lib/constants';

async function requestDesktopPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied';
  if (Notification.permission !== 'default') return Notification.permission;
  return Notification.requestPermission();
}

export function NotificationPreferences() {
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();
  const { register } = usePushSubscription();

  const [desktopEnabled, setDesktopEnabled] = useState(
    () =>
      typeof window !== 'undefined' &&
      localStorage.getItem(STORAGE_KEYS.desktopNotifications) === 'true',
  );
  const [notificationSupported] = useState(
    () => typeof window !== 'undefined' && 'Notification' in window,
  );
  const [permissionDenied, setPermissionDenied] = useState(
    () =>
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'denied',
  );
  const [isIosNonPwa] = useState(() => {
    if (typeof window === 'undefined') return false;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isPwa = window.matchMedia('(display-mode: standalone)').matches;
    return ios && !isPwa;
  });

  if (!profile?.email) return null;

  function handleEmailToggle(value: boolean) {
    startTransition(async () => {
      const result = await updateEmailNotifications(value);
      if ('emailNotifications' in result) {
        queryClient.setQueryData(profileQueryKey, (prev: typeof profile) =>
          prev
            ? { ...prev, emailNotifications: result.emailNotifications }
            : prev,
        );
      } else {
        toast.error(
          'Failed to update notification preferences. Please try again.',
        );
      }
    });
  }

  async function handleDesktopToggle(checked: boolean) {
    if (checked) {
      const permission = await requestDesktopPermission();
      if (permission !== 'granted') {
        setPermissionDenied(permission === 'denied');
        setDesktopEnabled(false);
        return;
      }
    }
    checked
      ? localStorage.setItem(STORAGE_KEYS.desktopNotifications, 'true')
      : localStorage.removeItem(STORAGE_KEYS.desktopNotifications);
    setDesktopEnabled(checked);
    if (checked) register();
  }

  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <h3 className="mb-3 text-[0.6875rem] uppercase tracking-wide text-text-muted">
        Notifications
      </h3>

      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Email notifications</p>
            <p className="text-xs text-text-muted">
              Partner requests, session confirmations, and updates
            </p>
          </div>
          <Switch
            checked={profile.emailNotifications}
            onCheckedChange={handleEmailToggle}
            disabled={isPending}
          />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Push notifications</p>
            <p className="text-xs text-text-muted">
              {isIosNonPwa
                ? 'Add PairWaddle to your Home Screen to enable push notifications'
                : permissionDenied
                  ? 'Blocked in browser settings — update site permissions to enable'
                  : 'Show OS notifications when a new event arrives (this device only)'}
            </p>
          </div>
          <Switch
            checked={desktopEnabled}
            disabled={isIosNonPwa || permissionDenied || !notificationSupported}
            onCheckedChange={handleDesktopToggle}
          />
        </div>
      </div>
    </div>
  );
}
