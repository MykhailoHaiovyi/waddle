'use client';

import { useEffect, useState } from 'react';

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

type EndPartnershipDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  partnerName: string | null;
  isPending: boolean;
  onConfirm: () => void;
};

export function EndPartnershipDialog({
  open,
  onOpenChange,
  partnerName,
  isPending,
  onConfirm,
}: EndPartnershipDialogProps) {
  const [countdown, setCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (!open) {
      setCountdown(null);
      return;
    }
    setCountdown(5);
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-foreground">
            End partnership with {partnerName ?? 'this partner'}?
          </DialogTitle>
          <DialogDescription className="text-text-dim">
            Your session history will be preserved, but you will no longer be
            partnered. Both of you will reappear in the matches page and can
            find new partners.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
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
            disabled={isPending || (countdown !== null && countdown > 0)}
            onClick={onConfirm}
            className="cursor-pointer"
          >
            {isPending
              ? 'Ending...'
              : countdown && countdown > 0
                ? `End in ${countdown}s`
                : 'Yes, end partnership'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
