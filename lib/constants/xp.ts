import type { SessionType } from '@prisma/client';

export const XP_VALUES = {
  CHECKIN: 20,
  CODE_REVIEW: 30,
  LEARNING: 40,
  PAIR_PROGRAMMING: 50,
} satisfies Record<SessionType, number>;

export const XP_PER_MINUTE = {
  CHECKIN: 1,
  CODE_REVIEW: 1,
  LEARNING: 1,
  PAIR_PROGRAMMING: 1.5, // Pair programming is more valuable!
} satisfies Record<SessionType, number>;

export const XP_PER_LEVEL = 1000;

export function xpToLevel(xp: number): number {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}

export function xpToProgress(xp: number): number {
  return (xp % XP_PER_LEVEL) / XP_PER_LEVEL; // 0–1
}
