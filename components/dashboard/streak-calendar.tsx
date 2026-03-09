import { XP_PER_LEVEL, xpToLevel } from '@/lib/constants';
import { cn } from '@/lib/utils';

import type { CalendarDay } from '@/types/dashboard';

type StreakWidgetProps = {
  calendar: CalendarDay[];
  xp: number;
};

export function StreakWidget({ calendar, xp }: StreakWidgetProps) {
  const level = xpToLevel(xp);
  const xpInLevel = xp % XP_PER_LEVEL;
  const progressPercent = (xpInLevel / XP_PER_LEVEL) * 100;

  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      {/* 7-day streak bar */}
      <div className="mb-4 flex items-center justify-between md:justify-start md:gap-1.5">
        {calendar.map((day) => (
          <div key={day.date} className="flex flex-col items-center gap-1.5">
            <div
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded border text-xs md:h-7 md:w-7 md:text-[9px]',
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
                'text-[11px] md:text-[9px]',
                day.isToday ? 'text-teal' : 'text-text-muted',
              )}
            >
              {day.label}
            </span>
          </div>
        ))}
      </div>

      {/* XP progress — hidden on mobile (shown in AchievementsPreview card instead) */}
      <div className="hidden lg:flex items-center gap-3">
        <div className="flex-1">
          <div className="mb-1.5 flex justify-between text-xs text-text-muted md:text-[11px]">
            <span>XP Progress</span>
            <span>
              {xpInLevel} / {XP_PER_LEVEL} XP
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-sm bg-surface2 md:h-1">
            <div
              className="h-full rounded-sm bg-linear-to-r from-teal to-duck-blue"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <span className="shrink-0 rounded-md border border-duck-blue/30 bg-duck-blue-bg px-2.5 py-1 text-xs font-bold text-duck-blue md:py-0.5 md:text-[11px]">
          LVL {level}
        </span>
      </div>
    </div>
  );
}
