'use client';

import { useTransition } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { Switch } from '@/components/ui/switch';

import { profileQueryKey, useProfile } from '@/hooks/use-profile';

import { updateEmailNotifications } from '@/lib/actions/profile';

export function NotificationPreferences() {
  const { data: profile } = useProfile();
  const queryClient = useQueryClient();
  const [isPending, startTransition] = useTransition();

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

  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <h3 className="mb-3 text-[0.6875rem] uppercase tracking-wide text-text-muted">
        Notifications
      </h3>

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
    </div>
  );
}
