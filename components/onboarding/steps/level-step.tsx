'use client';

import { useOnboarding } from '@/components/onboarding/onboarding-context';

import { EXPERIENCE_LEVELS } from '@/lib/constants';
import { cn } from '@/lib/utils';

export function LevelStep() {
  const { experience, setExperience } = useOnboarding();

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold text-foreground">
        What's your experience level?
      </h2>
      <p className="mb-4 text-sm text-text-dim">
        This helps us find the right match for you.
      </p>

      <div className="flex flex-col gap-3">
        {EXPERIENCE_LEVELS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            onClick={() => setExperience(value)}
            className={cn(
              'cursor-pointer rounded-lg border p-4 text-left transition-colors',
              experience === value
                ? 'border-teal bg-teal-bg text-teal'
                : 'border-border text-text-dim hover:border-border-hv',
            )}
          >
            <span className="text-sm font-medium">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
