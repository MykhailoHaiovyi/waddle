import type { ExperienceLevel } from '@prisma/client';

export const EXPERIENCE_LEVELS: readonly {
  value: ExperienceLevel;
  label: string;
}[] = [
  { value: 'JUNIOR', label: 'Junior (0-2 years)' },
  { value: 'MID', label: 'Mid-level (2-5 years)' },
  { value: 'SENIOR', label: 'Senior (5+ years)' },
] as const;

export const EXPERIENCE_LABEL: Record<string, string> = {
  JUNIOR: 'Junior',
  MID: 'Mid-level',
  SENIOR: 'Senior',
} satisfies Record<ExperienceLevel, string>;
