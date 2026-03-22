'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Clock } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';

import { useActivePartners } from '@/hooks/use-active-partners';
import { dashboardStatsKey } from '@/hooks/use-dashboard';
import { matchesPrefetchConfig } from '@/hooks/use-matches';
import { useNavPrefetch } from '@/hooks/use-nav-prefetch';
import { recentSessionsKey, sessionsQueryKey } from '@/hooks/use-sessions';

import { logSession } from '@/lib/actions/sessions';
import { cn, initials } from '@/lib/utils';
import type { SessionData } from '@/lib/validations/session';
import { sessionSchema } from '@/lib/validations/session';

import type { LogSessionResult } from '@/types/sessions';

import { DurationSelect } from './duration-select';
import { SessionTypeChips } from './session-type-chips';
import { StarRating } from './star-rating';

export function LogSessionForm() {
  const queryClient = useQueryClient();
  const { data: partners = [], isLoading } = useActivePartners();
  const getPrefetchProps = useNavPrefetch({ discover: matchesPrefetchConfig });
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

  const onSubmit = async (data: SessionData) => {
    setMessage(null);

    let result: Awaited<ReturnType<typeof logSession>>;
    try {
      result = await logSession({
        ...data,
        description: data.description || undefined,
        rating: data.rating ?? undefined,
      });
    } catch {
      toast.error('Failed to log session. Please try again.');
      return;
    }

    if ('error' in result) {
      setMessage({ type: 'error', text: result.error });
      return;
    }

    const r = result as LogSessionResult;
    const text = `Session submitted! Your partner will confirm it to award ~${r.previewXpEarned} XP.`;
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
      <p className="mb-2 text-sm font-bold">Log a Session</p>

      <p className="mb-4 flex items-center gap-1.5 text-xs text-text-dim">
        <Clock size={12} className="shrink-0" />
        Your partner will receive a confirmation request. XP is awarded once
        they confirm.
      </p>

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
        {isLoading ? (
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-13 w-32 rounded-lg" />
            <Skeleton className="h-13 w-32 rounded-lg" />
          </div>
        ) : partners.length === 0 ? (
          <p className="text-sm text-text-muted">
            No active partners yet.{' '}
            <Link
              href="/matches/discover"
              className="text-teal hover:underline"
              {...getPrefetchProps('discover')}
            >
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
                    <Button
                      key={p.partnershipId}
                      type="button"
                      variant="outline"
                      onClick={() => field.onChange(p.partnershipId)}
                      className={cn(
                        'h-auto rounded-lg px-3 py-2',
                        selected
                          ? 'border-teal bg-teal-bg text-teal hover:bg-teal-bg hover:text-teal'
                          : 'border-border bg-surface2 text-text-dim hover:border-border-hv hover:bg-surface2 hover:text-text-dim',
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
                          {initials(p.partnerName)}
                        </div>
                      )}
                      <span className="text-sm font-medium">
                        {p.partnerName}
                      </span>
                    </Button>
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
            <SessionTypeChips value={field.value} onChange={field.onChange} />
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
            <DurationSelect value={field.value} onChange={field.onChange} />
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
        <div className="mt-1 flex justify-between">
          {errors.description ? (
            <p className="text-xs text-coral">{errors.description.message}</p>
          ) : (
            <span />
          )}
          <span className="text-xs text-text-muted">
            {(watch('description') ?? '').length}/500
          </span>
        </div>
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
            <StarRating
              value={field.value}
              onChange={field.onChange}
              className="lg:text-lg"
            />
          )}
        />
      </div>

      {/* Submit */}
      <Button
        type="submit"
        disabled={isSubmitting || !partnershipId || partners.length === 0}
        className="w-full cursor-pointer"
      >
        {isSubmitting
          ? 'Submitting...'
          : 'Submit session — partner will confirm'}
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
