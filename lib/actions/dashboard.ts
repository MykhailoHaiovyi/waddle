'use server';

import { DateTime } from 'luxon';

import { enqueueMatchScoreJob } from '@/lib/actions/match-scores';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { activePartnershipFilter } from '@/lib/partnerships';

import type { DashboardStats } from '@/types/dashboard';

function buildCalendar(dates: Date[], tz: string): DashboardStats['calendar'] {
  const activeDays = new Set(
    dates.map((d) => DateTime.fromJSDate(d).setZone(tz).toISODate()),
  );
  return Array.from({ length: 7 }, (_, i) => {
    const day = DateTime.now()
      .setZone(tz)
      .startOf('day')
      .minus({ days: 6 - i });
    const isoDate = day.toISODate() ?? day.toFormat('yyyy-MM-dd');
    return {
      date: isoDate,
      label: day.toFormat('ccc'),
      isToday: i === 6,
      active: activeDays.has(isoDate),
    };
  });
}

export async function getDashboardStats(): Promise<DashboardStats | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const me = session.user.id;

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const [user, sessionCount, partnerCount, recentSessions] = await Promise.all([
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
    db.pairSession.count({
      where: {
        status: 'CONFIRMED',
        partnership: { OR: [{ user1Id: me }, { user2Id: me }] },
      },
    }),
    db.partnership.count({ where: activePartnershipFilter(me) }),
    db.pairSession.findMany({
      where: { loggedById: me, createdAt: { gte: sevenDaysAgo } },
      select: { createdAt: true },
    }),
  ]);

  if (!user) return null;

  const tz = user.timezone ?? 'UTC';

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
    calendar: buildCalendar(
      recentSessions.map((s) => s.createdAt),
      tz,
    ),
  };
}

export async function toggleLooking(): Promise<{ isLooking: boolean } | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const me = session.user.id;

  const result = await db.$queryRaw<{ isLooking: boolean }[]>`
    UPDATE "User"
    SET "isLooking" = NOT "isLooking"
    WHERE id = ${me}
    RETURNING "isLooking"
  `;

  if (!result[0]) return null;

  const newIsLooking = result[0].isLooking;

  if (newIsLooking) {
    await enqueueMatchScoreJob(me);
  } else {
    await db.matchScore.deleteMany({
      where: { OR: [{ user1Id: me }, { user2Id: me }] },
    });
  }

  return { isLooking: newIsLooking };
}
