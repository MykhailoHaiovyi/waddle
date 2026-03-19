'use server';

import { auth } from '@/lib/auth';
import { BADGES } from '@/lib/constants';
import { db } from '@/lib/db';

import type {
  AchievementsPageData,
  AchievementsPreviewData,
  BadgeWithEarned,
} from '@/types';

import { awardBadgesForUser } from './mutations';

// ─── Preview data (lightweight — dashboard card) ───────────────

/**
 * Minimal query for the mobile achievements preview card.
 * Returns only the three fields needed to render level + XP bar + badge count.
 * Does NOT run lazy badge checks — those only happen on the full page.
 */
export async function getAchievementsPreviewData(): Promise<AchievementsPreviewData | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await db.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: {
      xp: true,
      level: true,
      _count: { select: { badges: true } },
    },
  });

  return {
    xp: user.xp,
    level: user.level,
    earnedCount: user._count.badges,
  };
}

// ─── Page data ─────────────────────────────────────────────────

export async function getAchievementsPageData(): Promise<AchievementsPageData | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const userId = session.user.id;

  const [user, activePartnerships] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        xp: true,
        level: true,
        streak: true,
        longestStreak: true,
        createdAt: true,
        badges: {
          select: {
            earnedAt: true,
            badge: { select: { slug: true } },
          },
        },
        _count: { select: { pairSessions: true } },
      },
    }),
    db.partnership.findMany({
      where: {
        status: 'ACTIVE',
        OR: [{ user1Id: userId }, { user2Id: userId }],
      },
      select: { id: true, startedAt: true },
    }),
  ]);

  const earnedMap = new Map(
    user.badges.map((ub) => [ub.badge.slug, ub.earnedAt.toISOString()]),
  );

  // ── Lazy-check time-based badges ──────────────────────────
  const lazyCheckSlugs: string[] = [];
  const now = Date.now();

  for (const p of activePartnerships) {
    const days = (now - p.startedAt.getTime()) / (1000 * 60 * 60 * 24);
    if (days >= 90 && !earnedMap.has('veteran')) lazyCheckSlugs.push('veteran');
    if (days >= 30 && !earnedMap.has('long-haul'))
      lazyCheckSlugs.push('long-haul');
  }

  // ── Lazy-check early-bird ──────────────────────────────────
  if (!earnedMap.has('early-bird')) {
    const rank = await db.user.count({
      where: { createdAt: { lt: user.createdAt } },
    });
    if (rank < 100) lazyCheckSlugs.push('early-bird');
  }

  // ── Award any lazy badges ──────────────────────────────────
  const uniqueLazySlugs = [...new Set(lazyCheckSlugs)].filter(
    (s) => !earnedMap.has(s),
  );

  if (uniqueLazySlugs.length > 0) {
    const lazyBadges = await db.badge.findMany({
      where: { slug: { in: uniqueLazySlugs } },
      select: { id: true, slug: true, name: true, emoji: true },
    });

    if (lazyBadges.length > 0) {
      await db.$transaction(async (tx) => {
        await tx.userBadge.createMany({
          data: lazyBadges.map((b) => ({ userId, badgeId: b.id })),
          skipDuplicates: true,
        });
        await tx.notification.createMany({
          data: lazyBadges.map((b) => ({
            userId,
            type: 'BADGE_EARNED' as const,
            message: `You earned the "${b.name}" ${b.emoji} badge!`,
            relatedId: b.id,
          })),
        });
      });

      const nowIso = new Date().toISOString();
      for (const b of lazyBadges) {
        earnedMap.set(b.slug, nowIso);
      }
    }
  }

  // ── Merge catalogue with earned state ─────────────────────
  const badges: BadgeWithEarned[] = BADGES.map((b) => ({
    ...b,
    earnedAt: earnedMap.get(b.slug) ?? null,
  }));

  return {
    badges,
    xp: user.xp,
    level: user.level,
    streak: user.streak,
    longestStreak: user.longestStreak,
    totalSessions: user._count.pairSessions,
    earnedCount: earnedMap.size,
  };
}
