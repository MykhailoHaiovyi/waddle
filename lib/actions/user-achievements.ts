'use server';

import { auth } from '@/lib/auth';
import { BADGES } from '@/lib/constants';
import { db } from '@/lib/db';

import type { BadgeWithEarned } from '@/types';

export async function getUserAchievements(
  targetUserId: string,
): Promise<BadgeWithEarned[] | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const earned = await db.userBadge.findMany({
    where: { userId: targetUserId },
    select: {
      earnedAt: true,
      badge: { select: { slug: true } },
    },
  });

  const earnedMap = new Map(
    earned.map((ub) => [ub.badge.slug, ub.earnedAt.toISOString()]),
  );

  return BADGES.map((b) => ({
    ...b,
    earnedAt: earnedMap.get(b.slug) ?? null,
  }));
}
