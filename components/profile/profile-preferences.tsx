'use client';

import { DeleteAccountDialog } from '@/components/profile/delete-account-dialog';
import { NotificationPreferences } from '@/components/profile/notification-preferences';
import { LogoutButton } from '@/components/shared/logout-button';

export function ProfilePreferences() {
  return (
    <div className="space-y-5">
      <NotificationPreferences />

      <div className="rounded-lg border border-border bg-surface p-5">
        <h3 className="mb-3 text-[0.6875rem] uppercase tracking-wide text-text-muted">
          Account
        </h3>

        <div className="space-y-2">
          <LogoutButton />
          <DeleteAccountDialog />
        </div>
      </div>
    </div>
  );
}
