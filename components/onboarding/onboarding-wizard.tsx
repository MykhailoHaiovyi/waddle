'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  OnboardingProvider,
  useOnboarding,
} from '@/components/onboarding/onboarding-context';
import { GoalsStep } from '@/components/onboarding/steps/goals-step';
import { SkillsStep } from '@/components/onboarding/steps/skills-step';
import { TimezoneStep } from '@/components/onboarding/steps/timezone-step';
import { DuckSvg } from '@/components/shared/duck-logo';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { completeOnboarding } from '@/lib/actions/onboarding';
import type { OnboardingData } from '@/lib/validations/onboarding';

const STEPS = ['Skills', 'Goals', 'Timezone'] as const;
const STEP_COMPONENTS = [SkillsStep, GoalsStep, TimezoneStep];

function WizardInner() {
  const router = useRouter();
  const { skills, goals, timezone, error, setError } = useOnboarding();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);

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
  const StepComponent = STEP_COMPONENTS[step];

  return (
    <div className="w-full max-w-lg">
      <div className="mb-8 flex flex-col items-center gap-3">
        <DuckSvg className="h-12 w-12" />
        <h1 className="font-syne text-2xl font-bold text-foreground">
          Welcome to Waddle
        </h1>
        <p className="text-sm text-text-dim">
          Step {step + 1} of {STEPS.length} &mdash; {STEPS[step]}
        </p>
      </div>

      <Progress value={progress} className="mb-8 h-1.5" />

      <StepComponent />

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

export function OnboardingWizard() {
  return (
    <OnboardingProvider>
      <WizardInner />
    </OnboardingProvider>
  );
}
