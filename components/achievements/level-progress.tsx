import { XP_PER_LEVEL } from '@/lib/constants';

type LevelProgressProps = {
  xp: number;
  level: number;
};

export function LevelProgress({ xp, level }: LevelProgressProps) {
  const xpInLevel = xp % XP_PER_LEVEL;
  const progressPercent = (xpInLevel / XP_PER_LEVEL) * 100;

  return (
    <div className="rounded-lg border border-border bg-surface p-4 md:p-5">
      <div className="flex items-end gap-3 mb-3">
        <span className="text-[42px] font-extrabold leading-none text-teal">
          {level}
        </span>
        <div className="flex flex-col pb-1">
          <span className="text-xs uppercase tracking-wider text-text-muted">
            Level
          </span>
          <span className="text-sm font-semibold text-foreground">
            {xpInLevel} / {XP_PER_LEVEL} XP
          </span>
        </div>
      </div>

      <div className="h-1.5 overflow-hidden rounded-sm bg-surface2">
        <div
          className="h-full rounded-sm bg-linear-to-r from-teal to-duck-blue transition-all"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <p className="mt-2 text-xs text-text-muted">
        {XP_PER_LEVEL - xpInLevel} XP to level {level + 1}
      </p>
    </div>
  );
}
