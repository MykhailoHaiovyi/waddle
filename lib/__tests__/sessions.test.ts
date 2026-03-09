import { DateTime, Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  calculateStreak,
  calculateXpEarned,
  computeSessionGamification,
} from '@/lib/sessions';

describe('calculateXpEarned', () => {
  it('returns XP based on duration and type (sqrt(30) * 1.5 + 50 flat for pair_programming)', () => {
    expect(calculateXpEarned(30, 'PAIR_PROGRAMMING')).toBe(58);
  });

  it('returns flat XP for 0 minutes', () => {
    expect(calculateXpEarned(0, 'PAIR_PROGRAMMING')).toBe(50);
  });
});

describe('calculateStreak', () => {
  const tz = 'America/New_York';

  // Fix "now" so tests are deterministic
  let restoreNow: () => void;

  beforeEach(() => {
    const fakeNow = DateTime.fromISO('2025-06-15T12:00:00', { zone: tz });
    Settings.now = () => fakeNow.toMillis();
    restoreNow = () => {
      Settings.now = () => Date.now();
    };
  });

  afterEach(() => {
    restoreNow();
  });

  it('returns 1 for first session (no lastActiveAt)', () => {
    expect(calculateStreak(0, null, tz)).toBe(1);
  });

  it('keeps streak if already logged today', () => {
    const today = DateTime.fromISO('2025-06-15T08:00:00', {
      zone: tz,
    }).toJSDate();
    expect(calculateStreak(5, today, tz)).toBe(5);
  });

  it('increments streak for consecutive day', () => {
    const yesterday = DateTime.fromISO('2025-06-14T20:00:00', {
      zone: tz,
    }).toJSDate();
    expect(calculateStreak(3, yesterday, tz)).toBe(4);
  });

  it('resets streak after a gap of 2+ days', () => {
    const twoDaysAgo = DateTime.fromISO('2025-06-13T10:00:00', {
      zone: tz,
    }).toJSDate();
    expect(calculateStreak(7, twoDaysAgo, tz)).toBe(1);
  });

  it('defaults to UTC when timezone is null', () => {
    const fakeNow = DateTime.fromISO('2025-06-15T12:00:00', { zone: 'UTC' });
    Settings.now = () => fakeNow.toMillis();

    const yesterdayUTC = DateTime.fromISO('2025-06-14T23:00:00', {
      zone: 'UTC',
    }).toJSDate();
    expect(calculateStreak(2, yesterdayUTC, null)).toBe(3);
  });

  it('respects timezone boundaries', () => {
    // It's June 15 12:00 in New York (June 15 16:00 UTC).
    // A session at June 15 03:00 UTC is still June 14 23:00 in New York → yesterday → streak increments.
    const lateNightUTC = new Date('2025-06-15T03:00:00Z');
    expect(calculateStreak(4, lateNightUTC, tz)).toBe(5);
  });
});

describe('computeSessionGamification', () => {
  let restoreNow: () => void;

  beforeEach(() => {
    const fakeNow = DateTime.fromISO('2025-06-15T12:00:00', { zone: 'UTC' });
    Settings.now = () => fakeNow.toMillis();
    restoreNow = () => {
      Settings.now = () => Date.now();
    };
  });

  afterEach(() => {
    restoreNow();
  });

  it('computes xp, level, and streak together', () => {
    const result = computeSessionGamification({
      currentXp: 980,
      currentLevel: 1,
      currentStreak: 3,
      lastActiveAt: DateTime.fromISO('2025-06-14T10:00:00', {
        zone: 'UTC',
      }).toJSDate(),
      timezone: 'UTC',
      durationMins: 45,
      type: 'PAIR_PROGRAMMING',
    });

    expect(result.xpEarned).toBe(60);
    expect(result.newXp).toBe(1040);
    expect(result.newLevel).toBe(2); // crossed 1000 XP
    expect(result.newStreak).toBe(4); // consecutive day
    expect(result.leveledUp).toBe(true);
  });

  it('does not flag leveledUp when staying on the same level', () => {
    const result = computeSessionGamification({
      currentXp: 100,
      currentLevel: 1,
      currentStreak: 1,
      lastActiveAt: null,
      timezone: null,
      durationMins: 10,
      type: 'PAIR_PROGRAMMING',
    });

    expect(result.xpEarned).toBe(55);
    expect(result.newXp).toBe(155);
    expect(result.newLevel).toBe(1);
    expect(result.leveledUp).toBe(false);
    expect(result.newStreak).toBe(1);
  });
});
