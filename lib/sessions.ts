import { DateTime } from 'luxon';

import { xpToLevel } from '@/lib/constants';

export type GamificationInput = {
  currentXp: number;
  currentLevel: number;
  currentStreak: number;
  lastActiveAt: Date | null;
  timezone: string | null;
  durationMins: number;
};

export type GamificationResult = {
  xpEarned: number;
  newXp: number;
  newLevel: number;
  newStreak: number;
  leveledUp: boolean;
};

/**
 * Calculate XP earned from a session.
 * 1 XP per minute of session duration.
 */
export function calculateXpEarned(durationMins: number): number {
  return durationMins;
}

/**
 * Calculate the updated streak based on the user's last active date,
 * comparing in the user's timezone so late-night sessions don't
 * roll into the next UTC day.
 */
export function calculateStreak(
  currentStreak: number,
  lastActiveAt: Date | null,
  timezone: string | null,
): number {
  const tz = timezone ?? 'UTC';
  const today = DateTime.now().setZone(tz).startOf('day');
  const lastActive = lastActiveAt
    ? DateTime.fromJSDate(lastActiveAt).setZone(tz).startOf('day')
    : null;
  const diffDays = lastActive ? today.diff(lastActive, 'days').days : null;

  if (diffDays === 0) return currentStreak; // already logged today
  if (diffDays === 1) return currentStreak + 1; // consecutive day
  return 1; // gap or first session
}

/**
 * Compute the full gamification update for a logged session.
 * Pure function — no DB or auth access.
 */
export function computeSessionGamification(
  input: GamificationInput,
): GamificationResult {
  const xpEarned = calculateXpEarned(input.durationMins);
  const newXp = input.currentXp + xpEarned;
  const newLevel = xpToLevel(newXp);
  const newStreak = calculateStreak(
    input.currentStreak,
    input.lastActiveAt,
    input.timezone,
  );

  return {
    xpEarned,
    newXp,
    newLevel,
    newStreak,
    leveledUp: newLevel > input.currentLevel,
  };
}
