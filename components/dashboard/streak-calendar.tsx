import { cn } from '@/lib/utils';
import type { CalendarDay } from '@/types/dashboard';

type StreakWidgetProps = {
  calendar: CalendarDay[];
  xp: number;
  level: number;
  xpToNextLevel: number;
};

export function StreakWidget({
  calendar,
  xp,
  level,
  xpToNextLevel,
}: StreakWidgetProps) {
  const xpInLevel = xp % 1000;
  const xpForLevel = xpInLevel + xpToNextLevel;
  const progressPercent = (xpInLevel / xpForLevel) * 100;

  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      {/* 7-day streak bar */}
      <div className="mb-3.5 flex items-center gap-1.5">
        {calendar.map((day) => (
          <div key={day.date} className="flex flex-col items-center gap-1">
            <div
              className={cn(
                'flex h-5.5 w-5.5 items-center justify-center rounded border text-[9px]',
                day.active &&
                  !day.isToday &&
                  'border-teal-border bg-teal-bg text-teal',
                day.isToday && 'border-teal bg-teal font-bold text-surface',
                !day.active &&
                  !day.isToday &&
                  'border-border bg-surface2 text-text-muted',
              )}
            >
              {day.isToday ? '▶' : day.active ? '✓' : ''}
            </div>
            <span
              className={cn(
                'text-[9px]',
                day.isToday ? 'text-teal' : 'text-text-muted',
              )}
            >
              {day.label}
            </span>
          </div>
        ))}
      </div>

      {/* XP progress */}
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <div className="mb-1.5 flex justify-between text-[11px] text-text-muted">
            <span>XP Progress</span>
            <span>
              {xpInLevel} / {xpForLevel} XP
            </span>
          </div>
          <div className="h-1 overflow-hidden rounded-sm bg-surface2">
            <div
              className="h-full rounded-sm bg-linear-to-r from-teal to-duck-blue"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <span className="shrink-0 rounded-md border border-duck-blue/30 bg-duck-blue-bg px-2.5 py-0.5 text-[11px] font-bold text-duck-blue">
          LVL {level}
        </span>
      </div>
    </div>
  );
}
