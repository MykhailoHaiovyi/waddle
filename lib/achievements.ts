import type { SessionType } from '@prisma/client';

// ─── Context ──────────────────────────────────────────────────

/**
 * Pure data snapshot passed to the badge engine.
 * All DB fetching happens in the caller — this module stays testable.
 */
export type AchievementContext = {
  // Session stats
  totalSessions: number;
  sessionsByType: Partial<Record<SessionType, number>>;
  newStreak: number;
  newLevel: number;
  firstSessionCreatedAt: Date | null;
  firstPartnershipStartedAt: Date | null;

  // Partnership stats
  activePartnershipCount: number;

  // Profile completeness
  hasCompleteBio: boolean; // bio, timezone, and contactInfo are all non-empty
  skillCount: number;
  goalCount: number;

  // Already-earned slugs — used to skip re-awarding
  earnedSlugs: Set<string>;
};

// ─── Engine ───────────────────────────────────────────────────

/**
 * Returns slugs the user should be awarded NOW, given the context.
 * Only checks slugs present in `checkList` (callers pass a subset relevant
 * to the triggering event). Skips anything already in `earnedSlugs`.
 */
export function computeNewBadgeSlugs(
  context: AchievementContext,
  checkList: string[],
): string[] {
  const toAward: string[] = [];

  const check = (slug: string, condition: boolean) => {
    if (
      checkList.includes(slug) &&
      !context.earnedSlugs.has(slug) &&
      condition
    ) {
      toAward.push(slug);
    }
  };

  // ── Session counts ─────────────────────────────────────────
  check('first-session', context.totalSessions >= 1);
  check('connected', context.totalSessions >= 10);
  check('dedicated', context.totalSessions >= 25);
  check('centurion', context.totalSessions >= 100);

  // ── Session type counts ────────────────────────────────────
  check('reviewer', (context.sessionsByType.CODE_REVIEW ?? 0) >= 10);
  check('teacher', (context.sessionsByType.LEARNING ?? 0) >= 10);
  check('pair-pro', (context.sessionsByType.PAIR_PROGRAMMING ?? 0) >= 10);

  // ── Fast start: first session within 24h of first partnership ─
  if (
    context.firstSessionCreatedAt !== null &&
    context.firstPartnershipStartedAt !== null
  ) {
    const diffMs =
      context.firstSessionCreatedAt.getTime() -
      context.firstPartnershipStartedAt.getTime();
    check('fast-start', diffMs >= 0 && diffMs <= 24 * 60 * 60 * 1000);
  }

  // ── Streaks ───────────────────────────────────────────────
  check('on-fire', context.newStreak >= 7);
  check('committed', context.newStreak >= 30);
  check('unstoppable', context.newStreak >= 60);

  // ── Levels ────────────────────────────────────────────────
  check('level-5', context.newLevel >= 5);
  check('level-10', context.newLevel >= 10);
  check('level-20', context.newLevel >= 20);

  // ── Partnerships ──────────────────────────────────────────
  check('first-match', context.activePartnershipCount >= 1);
  check('duo', context.activePartnershipCount >= 2);

  // ── Profile ───────────────────────────────────────────────
  check(
    'complete-profile',
    context.hasCompleteBio &&
      context.skillCount >= 1 &&
      context.goalCount >= 1,
  );

  return toAward;
}
