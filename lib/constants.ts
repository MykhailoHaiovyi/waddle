import type { SessionType } from '@/generated/prisma';

export const TECH_SKILLS = [
  'React',
  'TypeScript',
  'JavaScript',
  'Node.js',
  'Python',
  'Go',
  'Rust',
  'Java',
  'C#',
  'C++',
  'Vue',
  'Angular',
  'Svelte',
  'Next.js',
  'Remix',
  'GraphQL',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'Redis',
  'Docker',
  'Kubernetes',
  'AWS',
  'GCP',
  'Azure',
  'Terraform',
  'Swift',
  'Kotlin',
  'Flutter',
  'React Native',
] as const;

export const GOAL_TYPES = [
  { value: 'LEARNING_TOGETHER', label: 'Learning Together' },
  { value: 'ACCOUNTABILITY', label: 'Accountability' },
  { value: 'PAIR_PROGRAMMING', label: 'Pair Programming' },
  { value: 'CODE_REVIEWS', label: 'Code Reviews' },
] as const;

export const XP_VALUES = {
  CHECKIN: 20,
  CODE_REVIEW: 30,
  LEARNING: 40,
  PAIR_PROGRAMMING: 50,
} satisfies Record<SessionType, number>;

export const XP_PER_LEVEL = 1000;

export function xpToLevel(xp: number): number {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}

export function xpToProgress(xp: number): number {
  return (xp % XP_PER_LEVEL) / XP_PER_LEVEL; // 0–1
}
