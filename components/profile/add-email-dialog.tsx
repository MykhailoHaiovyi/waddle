'use client';

import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { prepareEmailLink } from '@/lib/actions/account';

const schema = z.object({
  email: z.email('Enter a valid email address'),
});
type FormValues = z.infer<typeof schema>;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function AddEmailDialog({ open, onOpenChange }: Props) {
  const [isPending, setIsPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sentEmail, setSentEmail] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  });

  const handleOpenChange = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      reset();
      setSent(false);
      setSentEmail('');
    }
  };

  const onSubmit = async ({ email }: FormValues) => {
    setIsPending(true);
    try {
      await prepareEmailLink(email);
      setSentEmail(email);
      setSent(true);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Failed to send verification email. Please try again.',
      );
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-foreground">Add email login</DialogTitle>
          <DialogDescription className="text-text-dim">
            {sent
              ? 'Check your inbox and click the link to verify your address.'
              : "Enter your email address. We'll send you a verification link."}
          </DialogDescription>
        </DialogHeader>

        {sent ? (
          <>
            <p className="text-sm text-foreground">
              A verification link was sent to{' '}
              <span className="font-medium">{sentEmail}</span>. The link expires
              in 1 hour.
            </p>
            <DialogFooter>
              <Button
                type="button"
                onClick={() => handleOpenChange(false)}
                className="cursor-pointer"
              >
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-col gap-1.5">
              <Label
                htmlFor="add-email-input"
                className="text-sm text-foreground"
              >
                Email address
              </Label>
              <Input
                id="add-email-input"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus
                className="bg-surface2 text-[0.8125rem] focus-visible:ring-teal"
                {...register('email')}
              />
              {errors.email && (
                <p className="text-[0.6875rem] text-coral">
                  {errors.email.message}
                </p>
              )}
            </div>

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
                type="submit"
                disabled={isPending}
                className="cursor-pointer"
              >
                {isPending ? 'Sending...' : 'Send verification link'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
