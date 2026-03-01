'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DuckSvg } from '@/components/shared/duck-logo';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { completeOnboarding } from '@/lib/actions/onboarding';
import { GOAL_TYPES, TECH_SKILLS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import type { OnboardingData } from '@/lib/validations/onboarding';

const STEPS = ['Skills', 'Goals', 'Timezone'] as const;

const COMMON_TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'America/Toronto',
  'America/Vancouver',
  'America/Sao_Paulo',
  'America/Argentina/Buenos_Aires',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Amsterdam',
  'Europe/Stockholm',
  'Europe/Warsaw',
  'Europe/Kyiv',
  'Europe/Moscow',
  'Europe/Istanbul',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Bangkok',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Australia/Melbourne',
  'Pacific/Auckland',
];

function formatTimezone(tz: string): string {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      timeZoneName: 'shortOffset',
    });
    const parts = formatter.formatToParts(now);
    const offset = parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
    return `${tz.replace(/_/g, ' ')} (${offset})`;
  } catch {
    return tz;
  }
}

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [skills, setSkills] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [timezone, setTimezone] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const toggleSkill = (skill: string) => {
    setSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill],
    );
    setError(null);
  };

  const toggleGoal = (goal: string) => {
    setGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal],
    );
    setError(null);
  };

  const canAdvance = () => {
    if (step === 0) return skills.length > 0;
    if (step === 1) return goals.length > 0;
    if (step === 2) return timezone.length > 0;
    return false;
  };

  const handleNext = () => {
    if (!canAdvance()) {
      if (step === 0) setError('Select at least one skill');
      if (step === 1) setError('Select at least one goal');
      if (step === 2) setError('Select your timezone');
      return;
    }
    setError(null);
    setStep((s) => s + 1);
  };

  const handleSubmit = async () => {
    if (!canAdvance()) {
      setError('Select your timezone');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const body: OnboardingData = {
        skills,
        goals: goals as OnboardingData['goals'],
        timezone,
      };
      const result = await completeOnboarding(body);

      if ('error' in result) {
        setError(result.error ?? 'Something went wrong');
        setSubmitting(false);
        return;
      }

      router.push('/dashboard');
    } catch {
      setError('Something went wrong');
      setSubmitting(false);
    }
  };

  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <div className="w-full max-w-lg">
      <div className="mb-8 flex flex-col items-center gap-3">
        <DuckSvg className="h-12 w-12" />
        <h1 className="font-syne text-2xl font-bold text-foreground">Welcome to Waddle</h1>
        <p className="text-sm text-text-dim">
          Step {step + 1} of {STEPS.length} &mdash; {STEPS[step]}
        </p>
      </div>

      <Progress value={progress} className="mb-8 h-1.5" />

      {step === 0 && (
        <div>
          <h2 className="mb-1 text-lg font-semibold text-foreground">
            What technologies do you work with?
          </h2>
          <p className="mb-4 text-sm text-text-dim">
            Select all that apply. This helps us find the best matches.
          </p>

          <div className="flex flex-wrap gap-2">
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
      )}

      {step === 1 && (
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
      )}

      {step === 2 && (
        <div>
          <h2 className="mb-1 text-lg font-semibold text-foreground">What's your timezone?</h2>
          <p className="mb-4 text-sm text-text-dim">
            We auto-detected yours. Change it if needed.
          </p>

          <Select value={timezone} onValueChange={setTimezone}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select timezone" />
            </SelectTrigger>

            <SelectContent>
              {COMMON_TIMEZONES.map((tz) => (
                <SelectItem key={tz} value={tz}>
                  {formatTimezone(tz)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {error && <p className="mt-4 text-sm text-coral">{error}</p>}

      <div className="mt-8 flex gap-3">
        {step > 0 && (
          <Button
            variant="outline"
            className="cursor-pointer border-border bg-surface2 text-foreground hover:bg-surface2/80"
            onClick={() => {
              setStep((s) => s - 1);
              setError(null);
            }}
          >
            Back
          </Button>
        )}

        <Button
          className="ml-auto cursor-pointer"
          onClick={step === STEPS.length - 1 ? handleSubmit : handleNext}
          disabled={submitting}
        >
          {step === STEPS.length - 1
            ? submitting
              ? 'Saving...'
              : 'Complete'
            : 'Next'}
        </Button>
      </div>
    </div>
  );
}
