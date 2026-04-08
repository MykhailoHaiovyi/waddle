'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Switch } from '@/components/ui/switch';

import { dashboardStatsKey } from '@/hooks/dashboard/use-dashboard';
import { useInvalidate } from '@/hooks/shared/use-invalidate';

import { toggleLooking } from '@/lib/actions/dashboard';
import { cn } from '@/lib/utils';

import type { DashboardStats } from '@/types/dashboard';

type StatusBannerProps = {
  isLooking: boolean;
  activePartners: number;
  maxPartners: number;
};

export function StatusBanner({
  isLooking,
  activePartners,
  maxPartners,
}: StatusBannerProps) {
  const atLimit = activePartners >= maxPartners;
  const queryClient = useQueryClient();
  const invalidate = useInvalidate();

  const mutation = useMutation({
    mutationFn: async () => {
      const result = await toggleLooking();
      if (!result.ok) throw new Error(result.error);
      return result.data;
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: dashboardStatsKey });
      const previous =
        queryClient.getQueryData<DashboardStats>(dashboardStatsKey);
      queryClient.setQueryData<DashboardStats | null>(
        dashboardStatsKey,
        (old) => (old ? { ...old, isLooking: !old.isLooking } : old),
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(dashboardStatsKey, context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: dashboardStatsKey });
      invalidate.matches();
      invalidate.partners();
    },
  });

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg border px-4 py-3.5',
        isLooking
          ? 'border-teal-border bg-teal-bg'
          : 'border-border bg-transparent',
      )}
    >
      <span
        className={cn(
          'inline-block h-2.25 w-2.25 shrink-0 rounded-full',
          isLooking ? 'animate-pulse bg-teal' : 'bg-text-muted',
        )}
      />

      <div className="flex-1">
        <p className="text-sm font-semibold">
          {isLooking ? 'Actively looking for a partner' : 'Not looking'}
        </p>
        <p className="mt-0.5 text-xs text-text-muted">
          {isLooking
            ? 'Potential matches found this week'
            : atLimit
              ? `Partner limit reached (${maxPartners}/${maxPartners})`
              : null}
        </p>
      </div>

      <Switch
        checked={isLooking}
        onCheckedChange={() => mutation.mutate()}
        disabled={mutation.isPending || (!isLooking && atLimit)}
        aria-label={
          isLooking
            ? 'Stop looking for a partner'
            : 'Start looking for a partner'
        }
      />
    </div>
  );
}
