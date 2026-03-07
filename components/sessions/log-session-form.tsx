'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useActivePartners } from '@/hooks/use-active-partners';
import { dashboardStatsKey } from '@/hooks/use-dashboard';
import { recentSessionsKey, sessionsQueryKey } from '@/hooks/use-sessions';
import { logSession } from '@/lib/actions/sessions';
import { cn } from '@/lib/utils';
import type { SessionData } from '@/lib/validations/session';
import { sessionSchema } from '@/lib/validations/session';
import type { LogSessionResult } from '@/types/sessions';
import { LogSessionFormSkeleton } from './log-session-form-skeleton';

const SESSION_TYPES = [
  { value: 'CHECKIN', label: 'Check-in' },
  { value: 'CODE_REVIEW', label: 'Code review' },
  { value: 'LEARNING', label: 'Learning' },
  { value: 'PAIR_PROGRAMMING', label: 'Pair programming' },
] as const;

const DURATIONS = [15, 30, 45, 60, 90] as const;

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function LogSessionForm() {
  const queryClient = useQueryClient();
  const { data: partners = [], isLoading } = useActivePartners();
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    setValue,
    formState: { isSubmitting, errors },
  } = useForm<SessionData>({
    resolver: zodResolver(sessionSchema),
    mode: 'onSubmit',
    defaultValues: {
      partnershipId: '',
      type: 'CHECKIN',
      durationMins: 45,
      description: undefined,
      rating: undefined,
    },
  });

  const durationMins = watch('durationMins');
  const partnershipId = watch('partnershipId');

  // Auto-select if only 1 partner
  useEffect(() => {
    if (partners.length === 1 && !partnershipId) {
      setValue('partnershipId', partners[0].partnershipId);
    }
  }, [partners, partnershipId, setValue]);

  if (isLoading) return <LogSessionFormSkeleton />;

  const onSubmit = async (data: SessionData) => {
    setMessage(null);

    const result = await logSession({
      ...data,
      description: data.description || undefined,
      rating: data.rating ?? undefined,
    });

    if ('error' in result) {
      setMessage({ type: 'error', text: result.error });
      return;
    }

    const r = result as LogSessionResult;
    let text = `Session logged! +${r.xpEarned} XP`;
    if (r.leveledUp) text += ` — Level up! You're now Level ${r.newLevel}`;
    setMessage({ type: 'success', text });

    // Reset form but keep partner selected
    reset({
      partnershipId: data.partnershipId,
      type: 'CHECKIN',
      durationMins: 45,
      description: '',
      rating: undefined,
    });

    queryClient.invalidateQueries({ queryKey: sessionsQueryKey });
    queryClient.invalidateQueries({ queryKey: recentSessionsKey });
    queryClient.invalidateQueries({ queryKey: dashboardStatsKey });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="rounded-lg border border-border bg-surface p-4.5"
    >
      <p className="mb-4 text-sm font-bold">Log a Session</p>

      {/* Partner selector */}
      <div className="mb-4">
        <span className="mb-1.5 block text-[0.6875rem] uppercase tracking-wide text-text-muted">
          Partner
        </span>
        {errors.partnershipId && (
          <p className="mb-1 text-xs text-coral">
            {errors.partnershipId.message}
          </p>
        )}
        {partners.length === 0 ? (
          <p className="text-sm text-text-muted">
            No active partners yet.{' '}
            <Link href="/matches" className="text-teal hover:underline">
              Find a partner
            </Link>
          </p>
        ) : (
          <Controller
            name="partnershipId"
            control={control}
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {partners.map((p) => {
                  const selected = field.value === p.partnershipId;
                  return (
                    <button
                      key={p.partnershipId}
                      type="button"
                      onClick={() => field.onChange(p.partnershipId)}
                      className={cn(
                        'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 transition-colors',
                        selected
                          ? 'border-teal bg-teal-bg text-teal'
                          : 'border-border bg-surface2 text-text-dim hover:border-border-hv',
                      )}
                    >
                      {p.partnerAvatar ? (
                        <Image
                          src={p.partnerAvatar}
                          alt={p.partnerName}
                          width={36}
                          height={36}
                          className="h-9 w-9 rounded-full"
                        />
                      ) : (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-duck-blue-bg text-[13px] font-bold text-duck-blue">
                          {getInitials(p.partnerName)}
                        </div>
                      )}
                      <span className="text-sm font-medium">
                        {p.partnerName}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          />
        )}
      </div>

      {/* Session type toggle chips */}
      <div className="mb-4">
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
                      'cursor-pointer rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors',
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
      <div className="mb-4">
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

      {/* Description */}
      <div className="mb-4">
        <span className="mb-1.5 block text-[0.6875rem] uppercase tracking-wide text-text-muted">
          What did you work on?
        </span>
        <Textarea
          {...register('description')}
          rows={3}
          placeholder="Briefly describe what you covered in this session..."
        />
      </div>

      {/* Rating */}
      <div className="mb-4">
        <span className="mb-1.5 block text-[0.6875rem] uppercase tracking-wide text-text-muted">
          Rate this session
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
                    'cursor-pointer text-2xl transition-colors lg:text-lg',
                    star <= (field.value ?? 0) ? 'text-teal' : 'text-border',
                  )}
                >
                  ★
                </button>
              ))}
            </div>
          )}
        />
      </div>

      {/* Submit */}
      <Button
        type="submit"
        disabled={isSubmitting || !partnershipId || partners.length === 0}
        className="w-full cursor-pointer"
      >
        {isSubmitting ? 'Logging...' : `Log session → +${durationMins} XP`}
      </Button>

      {/* Message */}
      {message && (
        <p
          className={cn(
            'mt-3 text-sm',
            message.type === 'success' ? 'text-teal' : 'text-coral',
          )}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
