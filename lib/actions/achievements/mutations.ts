'use server';

import {
  type AchievementContext,
  computeNewBadgeSlugs,
} from '@/lib/achievements';
import { db } from '@/lib/db';

/**
 * Awards badges to a user based on the provided context.
 * Fetches the user's already-earned slugs from the DB, computes
 * which new ones apply, then writes UserBadge + Notification rows.
 *
 * Safe to call multiple times — `skipDuplicates` prevents double-awards.
 * Returns the slugs that were newly awarded (empty array = nothing new).
 */
export async function awardBadgesForUser(
  userId: string,
  checkList: string[],
  context: Omit<AchievementContext, 'earnedSlugs'>,
): Promise<string[]> {
  const earned = await db.userBadge.findMany({
    where: { userId },
    select: { badge: { select: { slug: true } } },
  });
  const earnedSlugs = new Set(earned.map((ub) => ub.badge.slug));

  const newSlugs = computeNewBadgeSlugs({ ...context, earnedSlugs }, checkList);
  if (newSlugs.length === 0) return [];

  const badges = await db.badge.findMany({
    where: { slug: { in: newSlugs } },
    select: { id: true, slug: true, name: true, emoji: true },
  });
  if (badges.length === 0) return [];

  await db.$transaction(async (tx) => {
    const alreadyEarned = await tx.userBadge.findMany({
      where: { userId, badgeId: { in: badges.map((b) => b.id) } },
      select: { badgeId: true },
    });
    const alreadyEarnedIds = new Set(alreadyEarned.map((ub) => ub.badgeId));
    const newBadges = badges.filter((b) => !alreadyEarnedIds.has(b.id));
    if (newBadges.length === 0) return;

    await tx.userBadge.createMany({
      data: newBadges.map((b) => ({ userId, badgeId: b.id })),
      skipDuplicates: true,
    });
    await tx.notification.createMany({
      data: newBadges.map((b) => ({
        userId,
        type: 'BADGE_EARNED' as const,
        message: `You earned the "${b.name}" ${b.emoji} badge!`,
        relatedId: b.id,
      })),
    });
  });

  return badges.map((b) => b.slug);
}
