'use client';

import { type ComponentType, useState } from 'react';
import { useRouter } from 'next/navigation';

import {
  OnboardingProvider,
  useOnboarding,
} from '@/components/onboarding/onboarding-context';
import { ContactStep } from '@/components/onboarding/steps/contact-step';
import { GoalsStep } from '@/components/onboarding/steps/goals-step';
import { LevelStep } from '@/components/onboarding/steps/level-step';
import { NameStep } from '@/components/onboarding/steps/name-step';
import { SkillsStep } from '@/components/onboarding/steps/skills-step';
import { TimezoneStep } from '@/components/onboarding/steps/timezone-step';
import { DuckSvg } from '@/components/shared/duck-logo';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

import { completeOnboarding } from '@/lib/actions/onboarding';
import type { OnboardingData } from '@/lib/validations/onboarding';

type StepName = 'Name' | 'Skills' | 'Goals' | 'Level' | 'Timezone' | 'Contact';

type WizardState = {
  name: string;
  skills: string[];
  goals: string[];
  experience: string;
  timezone: string;
  contactInfo: string;
};

const STEPS: Record<
  StepName,
  {
    component: ComponentType;
    error: string;
    isValid: (s: WizardState) => boolean;
  }
> = {
  Name: {
    component: NameStep,
    error: 'Name is required',
    isValid: (s) => s.name.trim().length > 0,
  },
  Skills: {
    component: SkillsStep,
    error: 'Select at least one skill',
    isValid: (s) => s.skills.length > 0,
  },
  Goals: {
    component: GoalsStep,
    error: 'Select at least one goal',
    isValid: (s) => s.goals.length > 0,
  },
  Level: {
    component: LevelStep,
    error: 'Select your experience level',
    isValid: (s) => s.experience.length > 0,
  },
  Timezone: {
    component: TimezoneStep,
    error: 'Select your timezone',
    isValid: (s) => s.timezone.length > 0,
  },
  Contact: {
    component: ContactStep,
    error: 'Contact information is required',
    isValid: (s) => s.contactInfo.trim().length > 0,
  },
};

const STEP_KEYS = Object.keys(STEPS) as StepName[];

function WizardInner() {
  const router = useRouter();
  const {
    name,
    skills,
    goals,
    experience,
    timezone,
    contactInfo,
    error,
    setError,
  } = useOnboarding();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const state: WizardState = {
    name,
    skills,
    goals,
    experience,
    timezone,
    contactInfo,
  };
  const canAdvance = () => STEPS[STEP_KEYS[step]].isValid(state);

  const handleNext = () => {
    if (!canAdvance()) {
      setError(STEPS[STEP_KEYS[step]].error);
      return;
    }
    setError(null);
    setStep((s) => s + 1);
  };

  const handleSubmit = async () => {
    if (!canAdvance()) {
      setError(STEPS[STEP_KEYS[step]].error);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const body: OnboardingData = {
        name,
        skills,
        goals: goals as OnboardingData['goals'],
        experience: experience as OnboardingData['experience'],
        timezone,
        contactInfo,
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

  const currentKey = STEP_KEYS[step];
  const { component: StepComponent } = STEPS[currentKey];
  const progress = (step / STEP_KEYS.length) * 100;

  return (
    <div className="w-full max-w-lg">
      <div className="mb-8 flex flex-col items-center gap-3">
        <DuckSvg className="h-12 w-12" />
        <h1 className="font-syne text-2xl font-bold text-foreground">
          Welcome to PairWaddle
        </h1>
        <p className="text-sm text-text-dim">
          Step {step + 1} of {STEP_KEYS.length} &mdash; {currentKey}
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
          onClick={step === STEP_KEYS.length - 1 ? handleSubmit : handleNext}
          disabled={submitting}
        >
          {step === STEP_KEYS.length - 1
            ? submitting
              ? 'Saving...'
              : 'Complete'
            : 'Next'}
        </Button>
      </div>
    </div>
  );
}

export function OnboardingWizard({
  initialName = '',
}: {
  initialName?: string;
}) {
  return (
    <OnboardingProvider initialName={initialName}>
      <WizardInner />
    </OnboardingProvider>
  );
}
