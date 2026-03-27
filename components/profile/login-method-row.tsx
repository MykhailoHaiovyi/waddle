'use client';

import { useState } from 'react';

import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { useInvalidate } from '@/hooks/use-invalidate';

import { addLoginMethod, removeAccount } from '@/lib/actions/account';

import type { Provider } from './provider-icon';
import { PROVIDER_LABELS, ProviderIcon } from './provider-icon';

type Props = {
  provider: Provider;
  accountId: string | null;
  linked: boolean;
  isOnly: boolean;
};

export function LoginMethodRow({ provider, accountId, linked, isOnly }: Props) {
  const invalidate = useInvalidate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [removing, setRemoving] = useState(false);

  const handleRemoveConfirm = async () => {
    if (!accountId) return;
    setRemoving(true);
    try {
      await removeAccount(accountId);
      await invalidate.linkedAccounts();
      setConfirmOpen(false);
    } catch {
      toast.error('Failed to remove login method. Please try again.');
    } finally {
      setRemoving(false);
    }
  };

  const handleAdd = async () => {
    try {
      await addLoginMethod(provider);
    } catch {
      toast.error('Failed to add login method. Please try again.');
    }
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ProviderIcon provider={provider} />
          <span className="text-sm text-foreground">
            {PROVIDER_LABELS[provider]}
          </span>
          {linked && (
            <Badge variant="secondary" className="px-1.5 py-0 text-[0.6875rem]">
              Connected
            </Badge>
          )}
        </div>

        {provider !== 'resend' &&
          (linked ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isOnly}
              onClick={() => setConfirmOpen(true)}
              className="h-7 text-[0.75rem] text-text-muted hover:text-coral disabled:opacity-40"
              title={
                isOnly ? 'Cannot remove your only login method' : undefined
              }
            >
              Remove
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleAdd}
              className="h-7 text-[0.75rem] text-text-muted hover:text-foreground"
            >
              Add
            </Button>
          ))}
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-foreground">
              Remove {PROVIDER_LABELS[provider]}?
            </DialogTitle>
            <DialogDescription className="text-text-dim">
              You won't be able to sign in with {PROVIDER_LABELS[provider]}{' '}
              anymore. Make sure you have another login method available.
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
              disabled={removing}
              onClick={handleRemoveConfirm}
              className="cursor-pointer"
            >
              {removing ? 'Removing...' : 'Yes, remove it'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
