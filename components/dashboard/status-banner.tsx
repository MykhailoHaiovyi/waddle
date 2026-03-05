'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Switch } from '@/components/ui/switch';
import { dashboardStatsKey } from '@/hooks/use-dashboard';
import { toggleLooking } from '@/lib/actions/dashboard';
import { cn } from '@/lib/utils';
import type { DashboardStats } from '@/types/dashboard';

type StatusBannerProps = {
  isLooking: boolean;
};

export function StatusBanner({ isLooking }: StatusBannerProps) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: toggleLooking,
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
    },
  });

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg border px-4 py-3',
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
        <p className="text-[13px] font-semibold">
          {isLooking ? 'Actively looking for a partner' : 'Not looking'}
        </p>
        {isLooking && (
          <p className="mt-0.5 text-[11px] text-text-muted">
            Potential matches found this week
          </p>
        )}
      </div>

      <Switch
        checked={isLooking}
        onCheckedChange={() => mutation.mutate()}
        disabled={mutation.isPending}
      />
    </div>
  );
}
