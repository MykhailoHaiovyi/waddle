'use client';

import type { ReactNode } from 'react';
import { createContext, useContext, useState } from 'react';

import { normalizeTimezone } from '@/lib/constants';

type OnboardingContextValue = {
  name: string;
  skills: string[];
  goals: string[];
  experience: string;
  timezone: string;
  contactInfo: string;
  error: string | null;
  setName: (name: string) => void;
  toggleSkill: (skill: string) => void;
  toggleGoal: (goal: string) => void;
  setExperience: (level: string) => void;
  setTimezone: (tz: string) => void;
  setContactInfo: (info: string) => void;
  setError: (err: string | null) => void;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({
  children,
  initialName = '',
}: {
  children: ReactNode;
  initialName?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [name, setNameState] = useState(initialName);
  const [skills, setSkills] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [experience, setExperience] = useState('');
  const [timezone, setTimezone] = useState(() =>
    normalizeTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone),
  );
  const [contactInfo, setContactInfo] = useState('');

  const setName = (n: string) => {
    setNameState(n);
    setError(null);
  };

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

  return (
    <OnboardingContext
      value={{
        name,
        skills,
        goals,
        experience,
        timezone,
        contactInfo,
        error,
        setName,
        toggleSkill,
        toggleGoal,
        setExperience,
        setTimezone,
        setContactInfo,
        setError,
      }}
    >
      {children}
    </OnboardingContext>
  );
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used within OnboardingProvider');
  }
  return ctx;
}
