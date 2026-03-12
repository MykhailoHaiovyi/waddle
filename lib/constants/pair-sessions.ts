import type { SessionType } from '@prisma/client';

export const SESSION_TYPES = [
  { value: 'CHECKIN', label: 'Check-in' },
  { value: 'CODE_REVIEW', label: 'Code review' },
  { value: 'LEARNING', label: 'Learning' },
  { value: 'PAIR_PROGRAMMING', label: 'Pair programming' },
] as const satisfies readonly { value: SessionType; label: string }[];

export const SESSION_DURATIONS = [15, 30, 45, 60, 90] as const;
