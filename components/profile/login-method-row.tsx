'use client';

import { useState } from 'react';
import { isRedirectError } from 'next/dist/client/components/redirect-error';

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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

import { useInvalidate } from '@/hooks/shared/use-invalidate';

import {
  addLoginMethod,
  removeAccount,
  removeEmail,
} from '@/lib/actions/account';

import { AddEmailDialog } from './add-email-dialog';
import type { Provider } from './provider-icon';
import { PROVIDER_LABELS, ProviderIcon } from './provider-icon';

type Props = {
  provider: Provider;
  accountId: string | null;
  linked: boolean;
  isOnly: boolean;
  isManaged: boolean;
};

function RemoveButton({
  disabled,
  disabledReason,
  onClick,
}: {
  disabled: boolean;
  disabledReason?: string;
  onClick: () => void;
}) {
  const button = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={disabled}
      onClick={onClick}
      className="h-7 text-[0.75rem] text-text-muted hover:text-coral disabled:pointer-events-none disabled:opacity-40"
    >
      Remove
    </Button>
  );

  if (!disabled || !disabledReason) return button;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">{button}</span>
      </TooltipTrigger>
      <TooltipContent>{disabledReason}</TooltipContent>
    </Tooltip>
  );
}

export function LoginMethodRow({
  provider,
  accountId,
  linked,
  isOnly,
  isManaged,
}: Props) {
  const invalidate = useInvalidate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [addEmailOpen, setAddEmailOpen] = useState(false);

  const handleRemoveConfirm = async () => {
    setRemoving(true);
    try {
      if (provider === 'resend') {
        await removeEmail();
      } else {
        if (!accountId) return;
        await removeAccount(accountId);
      }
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
    } catch (err) {
      if (isRedirectError(err)) throw err;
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

        {provider === 'resend' && !linked && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setAddEmailOpen(true)}
            className="h-7 text-[0.75rem] text-text-muted hover:text-foreground"
          >
            Add
          </Button>
        )}

        {provider === 'resend' && linked && (
          <RemoveButton
            disabled={isOnly || isManaged}
            disabledReason={
              isManaged
                ? 'Email is managed by your linked OAuth account'
                : isOnly
                  ? 'Cannot remove your only login method'
                  : undefined
            }
            onClick={() => setConfirmOpen(true)}
          />
        )}

        {provider !== 'resend' &&
          (linked ? (
            <RemoveButton
              disabled={isOnly}
              disabledReason={
                isOnly ? 'Cannot remove your only login method' : undefined
              }
              onClick={() => setConfirmOpen(true)}
            />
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

      <AddEmailDialog open={addEmailOpen} onOpenChange={setAddEmailOpen} />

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
