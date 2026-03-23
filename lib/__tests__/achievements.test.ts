import { describe, expect, it } from 'vitest';

import {
  type AchievementContext,
  computeNewBadgeSlugs,
} from '@/lib/achievements';

function makeContext(
  overrides: Partial<AchievementContext> = {},
): AchievementContext {
  return {
    totalSessions: 0,
    sessionsByType: {},
    newStreak: 0,
    newLevel: 1,
    firstSessionCreatedAt: null,
    firstPartnershipStartedAt: null,
    activePartnershipCount: 0,
    hasCompleteBio: false,
    skillCount: 0,
    goalCount: 0,
    earnedSlugs: new Set(),
    ...overrides,
  };
}

describe('computeNewBadgeSlugs — session count badges', () => {
  it('awards first-session at 1 session', () => {
    const ctx = makeContext({ totalSessions: 1 });
    expect(computeNewBadgeSlugs(ctx, ['first-session'])).toContain(
      'first-session',
    );
  });

  it('does not award first-session at 0 sessions', () => {
    const ctx = makeContext({ totalSessions: 0 });
    expect(computeNewBadgeSlugs(ctx, ['first-session'])).not.toContain(
      'first-session',
    );
  });

  it('awards connected at 10 sessions', () => {
    const ctx = makeContext({ totalSessions: 10 });
    expect(computeNewBadgeSlugs(ctx, ['connected'])).toContain('connected');
  });

  it('awards dedicated at 25 sessions', () => {
    const ctx = makeContext({ totalSessions: 25 });
    expect(computeNewBadgeSlugs(ctx, ['dedicated'])).toContain('dedicated');
  });

  it('awards centurion at 100 sessions', () => {
    const ctx = makeContext({ totalSessions: 100 });
    expect(computeNewBadgeSlugs(ctx, ['centurion'])).toContain('centurion');
  });
});

describe('computeNewBadgeSlugs — session type badges', () => {
  it('awards reviewer at 10 code reviews', () => {
    const ctx = makeContext({ sessionsByType: { CODE_REVIEW: 10 } });
    expect(computeNewBadgeSlugs(ctx, ['reviewer'])).toContain('reviewer');
  });

  it('does not award reviewer at 9 code reviews', () => {
    const ctx = makeContext({ sessionsByType: { CODE_REVIEW: 9 } });
    expect(computeNewBadgeSlugs(ctx, ['reviewer'])).not.toContain('reviewer');
  });

  it('awards teacher at 10 learning sessions', () => {
    const ctx = makeContext({ sessionsByType: { LEARNING: 10 } });
    expect(computeNewBadgeSlugs(ctx, ['teacher'])).toContain('teacher');
  });

  it('awards pair-pro at 10 pair programming sessions', () => {
    const ctx = makeContext({ sessionsByType: { PAIR_PROGRAMMING: 10 } });
    expect(computeNewBadgeSlugs(ctx, ['pair-pro'])).toContain('pair-pro');
  });
});

describe('computeNewBadgeSlugs — fast-start badge', () => {
  it('awards fast-start when first session is within 24h of partnership', () => {
    const start = new Date('2024-01-01T10:00:00Z');
    const session = new Date('2024-01-01T20:00:00Z'); // 10h later
    const ctx = makeContext({
      firstPartnershipStartedAt: start,
      firstSessionCreatedAt: session,
    });
    expect(computeNewBadgeSlugs(ctx, ['fast-start'])).toContain('fast-start');
  });

  it('does not award fast-start when first session is after 24h', () => {
    const start = new Date('2024-01-01T10:00:00Z');
    const session = new Date('2024-01-02T11:00:00Z'); // 25h later
    const ctx = makeContext({
      firstPartnershipStartedAt: start,
      firstSessionCreatedAt: session,
    });
    expect(computeNewBadgeSlugs(ctx, ['fast-start'])).not.toContain(
      'fast-start',
    );
  });

  it('does not award fast-start when session is before partnership', () => {
    const start = new Date('2024-01-02T10:00:00Z');
    const session = new Date('2024-01-01T10:00:00Z');
    const ctx = makeContext({
      firstPartnershipStartedAt: start,
      firstSessionCreatedAt: session,
    });
    expect(computeNewBadgeSlugs(ctx, ['fast-start'])).not.toContain(
      'fast-start',
    );
  });

  it('does not award fast-start when either date is null', () => {
    const ctx = makeContext({ firstPartnershipStartedAt: null });
    expect(computeNewBadgeSlugs(ctx, ['fast-start'])).not.toContain(
      'fast-start',
    );
  });
});

describe('computeNewBadgeSlugs — streak badges', () => {
  it('awards on-fire at streak 7', () => {
    const ctx = makeContext({ newStreak: 7 });
    expect(computeNewBadgeSlugs(ctx, ['on-fire'])).toContain('on-fire');
  });

  it('awards committed at streak 30', () => {
    const ctx = makeContext({ newStreak: 30 });
    expect(computeNewBadgeSlugs(ctx, ['committed'])).toContain('committed');
  });

  it('awards unstoppable at streak 60', () => {
    const ctx = makeContext({ newStreak: 60 });
    expect(computeNewBadgeSlugs(ctx, ['unstoppable'])).toContain('unstoppable');
  });
});

describe('computeNewBadgeSlugs — level badges', () => {
  it('awards level-5 at level 5', () => {
    const ctx = makeContext({ newLevel: 5 });
    expect(computeNewBadgeSlugs(ctx, ['level-5'])).toContain('level-5');
  });

  it('awards level-10 at level 10', () => {
    const ctx = makeContext({ newLevel: 10 });
    expect(computeNewBadgeSlugs(ctx, ['level-10'])).toContain('level-10');
  });

  it('awards level-20 at level 20', () => {
    const ctx = makeContext({ newLevel: 20 });
    expect(computeNewBadgeSlugs(ctx, ['level-20'])).toContain('level-20');
  });
});

describe('computeNewBadgeSlugs — partnership badges', () => {
  it('awards first-match at 1 active partnership', () => {
    const ctx = makeContext({ activePartnershipCount: 1 });
    expect(computeNewBadgeSlugs(ctx, ['first-match'])).toContain('first-match');
  });

  it('awards duo at 2 active partnerships', () => {
    const ctx = makeContext({ activePartnershipCount: 2 });
    expect(computeNewBadgeSlugs(ctx, ['duo'])).toContain('duo');
  });
});

describe('computeNewBadgeSlugs — profile badge', () => {
  it('awards complete-profile when bio, skill, and goal are all present', () => {
    const ctx = makeContext({
      hasCompleteBio: true,
      skillCount: 1,
      goalCount: 1,
    });
    expect(computeNewBadgeSlugs(ctx, ['complete-profile'])).toContain(
      'complete-profile',
    );
  });

  it('does not award complete-profile when bio is missing', () => {
    const ctx = makeContext({
      hasCompleteBio: false,
      skillCount: 1,
      goalCount: 1,
    });
    expect(computeNewBadgeSlugs(ctx, ['complete-profile'])).not.toContain(
      'complete-profile',
    );
  });

  it('does not award complete-profile when skills are missing', () => {
    const ctx = makeContext({
      hasCompleteBio: true,
      skillCount: 0,
      goalCount: 1,
    });
    expect(computeNewBadgeSlugs(ctx, ['complete-profile'])).not.toContain(
      'complete-profile',
    );
  });
});

describe('computeNewBadgeSlugs — already-earned guard', () => {
  it('skips slugs already in earnedSlugs', () => {
    const ctx = makeContext({
      totalSessions: 1,
      earnedSlugs: new Set(['first-session']),
    });
    expect(computeNewBadgeSlugs(ctx, ['first-session'])).not.toContain(
      'first-session',
    );
  });
});

describe('computeNewBadgeSlugs — checkList filter', () => {
  it('only awards slugs present in checkList', () => {
    const ctx = makeContext({ totalSessions: 100, newStreak: 60 });
    const result = computeNewBadgeSlugs(ctx, ['centurion']);
    expect(result).toContain('centurion');
    expect(result).not.toContain('unstoppable');
  });

  it('returns empty array when checkList is empty', () => {
    const ctx = makeContext({ totalSessions: 100 });
    expect(computeNewBadgeSlugs(ctx, [])).toEqual([]);
  });
});
