'use server';

import { DateTime } from 'luxon';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

import type { DashboardStats } from '@/types/dashboard';

export async function getDashboardStats(): Promise<DashboardStats | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const me = session.user.id;

  const [user, sessionCount, partnerCount] = await Promise.all([
    db.user.findUnique({
      where: { id: me },
      select: {
        xp: true,
        level: true,
        streak: true,
        longestStreak: true,
        lastActiveAt: true,
        isLooking: true,
        timezone: true,
        maxPartners: true,
      },
    }),
    db.pairSession.count({ where: { loggedById: me } }),
    db.partnership.count({
      where: (() => {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        return {
          status: 'ACTIVE' as const,
          OR: [{ user1Id: me }, { user2Id: me }],
          NOT: {
            AND: [
              { startedAt: { lte: sevenDaysAgo } },
              { sessions: { none: { createdAt: { gte: sevenDaysAgo } } } },
            ],
          },
        };
      })(),
    }),
  ]);

  if (!user) return null;

  const tz = user.timezone ?? 'UTC';
  const since = DateTime.now()
    .setZone(tz)
    .startOf('day')
    .minus({ days: 6 })
    .toJSDate();

  const recentSessions = await db.pairSession.findMany({
    where: { loggedById: me, createdAt: { gte: since } },
    select: { createdAt: true },
  });

  const activeDays = new Set(
    recentSessions.map((s) =>
      DateTime.fromJSDate(s.createdAt).setZone(tz).toISODate(),
    ),
  );

  const calendar = Array.from({ length: 7 }, (_, i) => {
    const day = DateTime.now()
      .setZone(tz)
      .startOf('day')
      .minus({ days: 6 - i });
    const isoDate = day.toISODate() ?? day.toFormat('yyyy-MM-dd');
    return {
      date: isoDate,
      label: day.toFormat('ccccc'),
      isToday: i === 6,
      active: activeDays.has(isoDate),
    };
  });

  return {
    xp: user.xp,
    level: user.level,
    streak: user.streak,
    longestStreak: user.longestStreak,
    isLooking: user.isLooking,
    xpToNextLevel: 1000 - (user.xp % 1000),
    totalSessions: sessionCount,
    activePartners: partnerCount,
    maxPartners: user.maxPartners,
    calendar,
  };
}

export async function toggleLooking(): Promise<{ isLooking: boolean } | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const me = session.user.id;

  const user = await db.user.findUnique({
    where: { id: me },
    select: { isLooking: true },
  });

  if (!user) return null;

  await db.user.update({
    where: { id: me },
    data: { isLooking: !user.isLooking },
  });

  return { isLooking: !user.isLooking };
}
