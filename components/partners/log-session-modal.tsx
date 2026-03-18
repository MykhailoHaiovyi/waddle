'use client';

import { useEffect } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { Clock } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';

import { DurationSelect } from '@/components/sessions/duration-select';
import { SessionTypeChips } from '@/components/sessions/session-type-chips';
import { StarRating } from '@/components/sessions/star-rating';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

import { useInvalidate } from '@/hooks/use-invalidate';

import { logSession } from '@/lib/actions/sessions';
import type { SessionData } from '@/lib/validations/session';
import { sessionSchema } from '@/lib/validations/session';

type LogSessionModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  partnershipId: string;
  partnerName: string;
};

export function LogSessionModal({
  open,
  onOpenChange,
  partnershipId,
  partnerName,
}: LogSessionModalProps) {
  const invalidate = useInvalidate();

  const {
    register,
    handleSubmit,
    control,
    setError,
    reset,
    watch,
    formState: { isSubmitting, errors },
  } = useForm<SessionData>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      partnershipId,
      type: 'CHECKIN',
      durationMins: 45,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        partnershipId,
        type: 'CHECKIN',
        durationMins: 45,
        description: undefined,
        rating: undefined,
      });
    }
  }, [open, partnershipId, reset]);

  const onSubmit = async (data: SessionData) => {
    const result = await logSession(data);
    if ('error' in result) {
      setError('root', { message: result.error });
      return;
    }
    invalidate.partners();
    invalidate.sessions();
    invalidate.dashboard();
    invalidate.achievements();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-border bg-surface">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold text-foreground">
            Logging session with{' '}
            <span className="text-teal">{partnerName}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          {/* Session type */}
          <div>
            <span className="mb-1.5 block text-[0.6875rem] uppercase tracking-wide text-text-muted">
              Session type
            </span>
            <Controller
              name="type"
              control={control}
              render={({ field }) => (
                <SessionTypeChips
                  value={field.value}
                  onChange={field.onChange}
                  size="sm"
                />
              )}
            />
          </div>

          {/* Duration */}
          <div>
            <span className="mb-1.5 block text-[0.6875rem] uppercase tracking-wide text-text-muted">
              Duration
            </span>
            <Controller
              name="durationMins"
              control={control}
              render={({ field }) => (
                <DurationSelect value={field.value} onChange={field.onChange} />
              )}
            />
          </div>

          {/* Notes */}
          <div>
            <span className="mb-1.5 block text-[0.6875rem] uppercase tracking-wide text-text-muted">
              Notes (optional)
            </span>
            <Textarea
              {...register('description')}
              rows={3}
              placeholder="What did you work on?"
            />
            <div className="mt-1 flex justify-between">
              {errors.description ? (
                <p className="text-xs text-coral">
                  {errors.description.message}
                </p>
              ) : (
                <span />
              )}
              <span className="text-xs text-text-muted">
                {(watch('description') ?? '').length}/500
              </span>
            </div>
          </div>

          {/* Rating */}
          <div>
            <span className="mb-1.5 block text-[0.6875rem] uppercase tracking-wide text-text-muted">
              Rating
            </span>
            <Controller
              name="rating"
              control={control}
              render={({ field }) => (
                <StarRating value={field.value} onChange={field.onChange} />
              )}
            />
          </div>

          <p className="flex items-center gap-1.5 text-xs text-text-dim">
            <Clock size={12} className="shrink-0" />
            Your partner will receive a confirmation request. XP is awarded once
            they confirm.
          </p>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-1 w-full cursor-pointer rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-60"
          >
            {isSubmitting
              ? 'Submitting...'
              : 'Submit session — partner will confirm'}
          </button>

          {errors.root && (
            <p className="text-center text-sm text-coral">
              {errors.root.message}
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
