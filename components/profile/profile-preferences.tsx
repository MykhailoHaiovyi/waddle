'use client';

import { useState } from 'react';
import { LogoutButton } from '@/components/shared/logout-button';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

type AccountInfo = {
  provider: string;
  providerAccountId: string;
} | null;

export function ProfilePreferences({ account }: { account: AccountInfo }) {
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [streakReminder, setStreakReminder] = useState(true);
  const [showXp, setShowXp] = useState(true);

  return (
    <div className="space-y-5">
      {/* Preferences card */}
      {/* <div className="rounded-lg border border-border bg-surface p-5">
        <h3 className="mb-3 text-[11px] uppercase tracking-wide text-text-muted">
          Preferences
        </h3>

        <div className="flex items-center justify-between border-b border-border py-3">
          <Label className="text-sm text-foreground">Email notifications</Label>
          <Switch
            checked={emailNotifications}
            onCheckedChange={setEmailNotifications}
          />
        </div>

        <div className="flex items-center justify-between border-b border-border py-3">
          <Label className="text-sm text-foreground">
            Weekly streak reminder
          </Label>
          <Switch
            checked={streakReminder}
            onCheckedChange={setStreakReminder}
          />
        </div>

        <div className="flex items-center justify-between py-3">
          <Label className="text-sm text-foreground">Show XP on profile</Label>
          <Switch checked={showXp} onCheckedChange={setShowXp} />
        </div>
      </div> */}

      {/* Account card */}
      <div className="rounded-lg border border-border bg-surface p-5">
        <h3 className="mb-3 text-[11px] uppercase tracking-wide text-text-muted">
          Account
        </h3>

        {account && (
          <div className="mb-4 flex items-center gap-3 rounded-md border border-border bg-surface2 px-3 py-2.5">
            <svg
              className="h-5 w-5 text-foreground"
              viewBox="0 0 24 24"
              fill="currentColor"
              role="img"
              aria-label="GitHub"
            >
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            <div className="text-sm">
              <p className="text-foreground">Connected via GitHub</p>
              <p className="text-text-dim">ID: {account.providerAccountId}</p>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <LogoutButton />

          <Button
            variant="ghost"
            size="sm"
            className="w-full cursor-pointer justify-start gap-2.5 px-2.5 text-[13px] text-danger hover:bg-danger-bg hover:text-danger"
            disabled
          >
            Delete account
          </Button>
        </div>
      </div>
    </div>
  );
}
