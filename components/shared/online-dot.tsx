import { cn } from '@/lib/utils';

type OnlineDotProps = {
  lastActiveAt: string | null;
  className?: string;
};

function getStatus(lastActiveAt: string | null) {
  if (!lastActiveAt) return 'offline';
  const diff = Date.now() - new Date(lastActiveAt).getTime();
  const mins = diff / 60_000;
  if (mins < 5) return 'online';
  if (mins < 1440) return 'away';
  return 'offline';
}

const dotColor = {
  online: 'bg-green-500',
  away: 'bg-yellow-500',
  offline: 'bg-zinc-500',
} as const;

const statusLabel = {
  online: 'Online now',
  away: 'Active today',
  offline: 'Offline',
} as const;

export function OnlineDot({ lastActiveAt, className }: OnlineDotProps) {
  const status = getStatus(lastActiveAt);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs text-text-dim',
        className,
      )}
    >
      <span className={cn('h-2 w-2 rounded-full', dotColor[status])} />
      {statusLabel[status]}
    </span>
  );
}
