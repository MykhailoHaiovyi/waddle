'use client';

import { useOnboarding } from '@/components/onboarding/onboarding-context';

import { GOAL_TYPES } from '@/lib/constants';
import { cn } from '@/lib/utils';

export function GoalsStep() {
  const { goals, toggleGoal } = useOnboarding();

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold text-foreground">
        What are you looking for?
      </h2>
      <p className="mb-4 text-sm text-text-dim">
        Select the goals that matter most to you.
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {GOAL_TYPES.map(({ value, label }) => {
          const selected = goals.includes(value);
          return (
            <button
              key={value}
              type="button"
              onClick={() => toggleGoal(value)}
              className={cn(
                'cursor-pointer rounded-lg border p-4 text-left transition-colors',
                selected
                  ? 'border-teal bg-teal-bg text-teal'
                  : 'border-border text-text-dim hover:border-border-hv',
              )}
            >
              <span className="text-sm font-medium">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
