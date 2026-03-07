'use client';

import { useOnboarding } from '@/components/onboarding/onboarding-context';

import { TECH_SKILLS } from '@/lib/constants';
import { cn } from '@/lib/utils';

export function SkillsStep() {
  const { skills, toggleSkill } = useOnboarding();

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold text-foreground">
        What technologies do you work with?
      </h2>
      <p className="mb-4 text-sm text-text-dim">
        Select all that apply. This helps us find the best matches.
      </p>

      <div className="flex max-h-37 flex-wrap gap-2 overflow-y-auto pr-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-teal [&::-webkit-scrollbar-track]:bg-surface2 [&::-webkit-scrollbar]:w-1.5">
        {TECH_SKILLS.map((skill) => {
          const selected = skills.includes(skill);
          return (
            <button
              key={skill}
              type="button"
              onClick={() => toggleSkill(skill)}
              className={cn(
                'cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors',
                selected
                  ? 'border-teal bg-teal-bg text-teal'
                  : 'border-border text-text-dim hover:border-border-hv',
              )}
            >
              {skill}
            </button>
          );
        })}
      </div>
    </div>
  );
}
