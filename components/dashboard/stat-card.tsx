import { cn } from '@/lib/utils';

type StatCardProps = {
  label: string;
  value: string | number;
  subtext: string;
  color?: string;
  emoji?: string;
};

export function StatCard({
  label,
  value,
  subtext,
  color,
  emoji,
}: StatCardProps) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-surface p-4">
      <span
        className={cn(
          'text-2xl font-extrabold leading-none md:text-[34px]',
          color,
        )}
      >
        {value}
      </span>
      <span className="text-[10px] uppercase tracking-wider text-text-muted">
        {label} {emoji}
      </span>
      <span className="text-[11px] text-teal">{subtext}</span>
    </div>
  );
}
