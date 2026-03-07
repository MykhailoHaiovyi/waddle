'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { logSession } from '@/lib/actions/partnerships';
import { cn } from '@/lib/utils';
import type { SessionData } from '@/lib/validations/session';
import { sessionSchema } from '@/lib/validations/session';

const SESSION_TYPES = [
  { value: 'CHECKIN', label: 'Check-in' },
  { value: 'CODE_REVIEW', label: 'Code review' },
  { value: 'LEARNING', label: 'Learning' },
  { value: 'PAIR_PROGRAMMING', label: 'Pair programming' },
] as const;

const DURATIONS = [15, 30, 45, 60, 90] as const;

type LogSessionModalProps = {
  partnershipId: string;
  partnerName: string;
  onClose: () => void;
};

export function LogSessionModal({
  partnershipId,
  partnerName,
  onClose,
}: LogSessionModalProps) {
  const {
    register,
    handleSubmit,
    control,
    setError,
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
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const onSubmit = async (data: SessionData) => {
    const result = await logSession(data);
    if ('error' in result) {
      setError('root', { message: result.error });
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl">
        <h2 className="mb-5 text-sm font-bold text-foreground">
          Logging session with{' '}
          <span className="text-teal">{partnerName}</span>
        </h2>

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
                <div className="flex flex-wrap gap-2">
                  {SESSION_TYPES.map((st) => {
                    const selected = field.value === st.value;
                    return (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => field.onChange(st.value)}
                        className={cn(
                          'cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
                          selected
                            ? 'border-teal bg-teal-bg text-teal'
                            : 'border-border text-text-dim hover:border-border-hv',
                        )}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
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
                <Select
                  value={String(field.value)}
                  onValueChange={(v) => field.onChange(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DURATIONS.map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {d} minutes
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() =>
                        field.onChange(star === field.value ? undefined : star)
                      }
                      className={cn(
                        'cursor-pointer text-2xl transition-colors',
                        star <= (field.value ?? 0)
                          ? 'text-teal'
                          : 'text-border',
                      )}
                    >
                      ★
                    </button>
                  ))}
                </div>
              )}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-1 w-full cursor-pointer rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-60"
          >
            {isSubmitting ? 'Logging...' : 'Log session'}
          </button>

          {errors.root && (
            <p className="text-center text-sm text-coral">
              {errors.root.message}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
