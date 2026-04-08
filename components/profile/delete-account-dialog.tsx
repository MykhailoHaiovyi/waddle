'use client';

import { useEffect, useState } from 'react';

import { signOut } from 'next-auth/react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

import { useDeleteAccount } from '@/hooks/profile/use-delete-account';

import { STORAGE_KEYS } from '@/lib/constants';

export function DeleteAccountDialog() {
  const [open, setOpen] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteAccountMutation = useDeleteAccount();

  useEffect(() => {
    if (!open) {
      setCountdown(null);
      return;
    }
    setCountdown(10);
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open]);

  const handleDelete = async () => {
    setDeleting(true);
    const result = await deleteAccountMutation.mutateAsync();
    if (!result.ok) {
      toast.error(result.error);
      setDeleting(false);
      setOpen(false);
      return;
    }

    // Clean up push subscription on this device (DB rows already cascade-deleted with the user)
    try {
      if ('serviceWorker' in navigator) {
        const registration = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
        ]);
        if (registration) {
          const subscription = await registration.pushManager.getSubscription();
          if (subscription) await subscription.unsubscribe();
        }
      }
    } catch {
      // SW cleanup is best-effort — don't block account deletion
    }
    localStorage.removeItem(STORAGE_KEYS.desktopNotifications);

    await signOut({ callbackUrl: '/' });
  };

  const confirmLabel = deleting
    ? 'Deleting...'
    : countdown && countdown > 0
      ? `Delete in ${countdown}s`
      : 'Yes, delete my account';

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="default"
          className="w-full cursor-pointer justify-start gap-2.5 px-2.5 text-[0.8125rem] text-danger hover:bg-danger-bg hover:text-danger"
        >
          Delete account
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-foreground">Delete account?</DialogTitle>
          <DialogDescription className="text-text-dim">
            This will permanently delete your account, matches, sessions, and
            all associated data. This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-4">
          <DialogClose asChild>
            <Button
              variant="secondary"
              type="button"
              className="cursor-pointer"
            >
              Cancel
            </Button>
          </DialogClose>
          <Button
            variant="destructive"
            type="button"
            disabled={deleting || countdown !== 0}
            onClick={handleDelete}
            className="cursor-pointer"
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
