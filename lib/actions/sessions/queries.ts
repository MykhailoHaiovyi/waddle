'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { computeSessionGamification } from '@/lib/sessions';

import type { PendingConfirmation, SessionRow } from '@/types/sessions';

const userGamificationSelect = {
  id: true,
  xp: true,
  level: true,
  streak: true,
  longestStreak: true,
  lastActiveAt: true,
  timezone: true,
} as const;

async function autoConfirmOverdueSessions(userId: string): Promise<void> {
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);

  // Only fetch the IDs needed to identify sessions — user gamification fields
  // are read inside each transaction to avoid stale values (Issue 9).
  const overdue = await db.pairSession.findMany({
    where: {
      status: 'PENDING',
      createdAt: { lt: cutoff },
      partnership: { OR: [{ user1Id: userId }, { user2Id: userId }] },
    },
    select: {
      id: true,
      type: true,
      durationMins: true,
      loggedById: true,
      partnership: {
        select: { user1Id: true, user2Id: true },
      },
    },
  });

  if (overdue.length === 0) return;

  const now = new Date();

  // Run all transactions in parallel. Each uses updateMany with a status guard
  // so concurrent calls (e.g. from getSessions + getPendingConfirmations firing
  // simultaneously) cannot double-award XP — only the first writer wins.
  await Promise.all(
    overdue.map(async (ps) => {
      const partnerId =
        ps.partnership.user1Id === ps.loggedById
          ? ps.partnership.user2Id
          : ps.partnership.user1Id;

      await db.$transaction(async (tx) => {
        const { count } = await tx.pairSession.updateMany({
          where: { id: ps.id, status: 'PENDING' },
          data: { status: 'CONFIRMED', confirmedAt: now },
        });

        // Another concurrent request already confirmed this session — skip.
        if (count === 0) return;

        // Fetch current user state inside the transaction so gamification is
        // computed from live values, not the snapshot taken before the loop.
        const [logger, partner] = await Promise.all([
          tx.user.findUniqueOrThrow({
            where: { id: ps.loggedById },
            select: userGamificationSelect,
          }),
          tx.user.findUniqueOrThrow({
            where: { id: partnerId },
            select: userGamificationSelect,
          }),
        ]);

        const loggerGamification = computeSessionGamification({
          type: ps.type,
          durationMins: ps.durationMins,
          currentXp: logger.xp,
          currentLevel: logger.level,
          currentStreak: logger.streak,
          lastActiveAt: logger.lastActiveAt,
          timezone: logger.timezone,
        });

        const partnerGamification = computeSessionGamification({
          type: ps.type,
          durationMins: ps.durationMins,
          currentXp: partner.xp,
          currentLevel: partner.level,
          currentStreak: partner.streak,
          lastActiveAt: partner.lastActiveAt,
          timezone: partner.timezone,
        });

        await tx.user.update({
          where: { id: logger.id },
          data: {
            xp: loggerGamification.newXp,
            level: loggerGamification.newLevel,
            streak: loggerGamification.newStreak,
            longestStreak: Math.max(
              logger.longestStreak,
              loggerGamification.newStreak,
            ),
            lastActiveAt: now,
          },
        });

        await tx.user.update({
          where: { id: partner.id },
          data: {
            xp: partnerGamification.newXp,
            level: partnerGamification.newLevel,
            streak: partnerGamification.newStreak,
            longestStreak: Math.max(
              partner.longestStreak,
              partnerGamification.newStreak,
            ),
            lastActiveAt: now,
          },
        });
      });
    }),
  );
}

export async function getPendingConfirmations(): Promise<
  PendingConfirmation[]
> {
  const session = await auth();
  if (!session?.user?.id) return [];

  const userId = session.user.id;

  await autoConfirmOverdueSessions(userId);

  const pending = await db.pairSession.findMany({
    where: {
      status: 'PENDING',
      loggedById: { not: userId },
      partnership: { OR: [{ user1Id: userId }, { user2Id: userId }] },
    },
    include: {
      partnership: {
        include: {
          user1: { select: { id: true, name: true, image: true } },
          user2: { select: { id: true, name: true, image: true } },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  return pending.map((ps) => {
    const logger =
      ps.partnership.user1Id === ps.loggedById
        ? ps.partnership.user1
        : ps.partnership.user2;
    return {
      id: ps.id,
      type: ps.type,
      durationMins: ps.durationMins,
      description: ps.description,
      partnerName: logger.name ?? 'Unknown',
      partnerAvatar: logger.image,
      previewXpEarned: ps.xpEarned,
      createdAt: ps.createdAt.toISOString(),
    };
  });
}

export async function getSessions(
  limit = 20,
  offset = 0,
  status?: 'PENDING' | 'CONFIRMED' | 'REJECTED',
): Promise<{ sessions: SessionRow[]; totalCount: number }> {
  const session = await auth();
  if (!session?.user?.id) return { sessions: [], totalCount: 0 };

  const userId = session.user.id;

  await autoConfirmOverdueSessions(userId);

  const where = {
    partnership: { OR: [{ user1Id: userId }, { user2Id: userId }] },
    ...(status ? { status } : {}),
  };

  const [pairSessions, totalCount] = await Promise.all([
    db.pairSession.findMany({
      where,
      include: {
        partnership: {
          include: {
            user1: { select: { id: true, name: true, image: true } },
            user2: { select: { id: true, name: true, image: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: offset,
      take: limit,
    }),
    db.pairSession.count({ where }),
  ]);

  const sessions: SessionRow[] = pairSessions.map((ps) => {
    const partner =
      ps.partnership.user1Id === userId
        ? ps.partnership.user2
        : ps.partnership.user1;
    return {
      id: ps.id,
      type: ps.type,
      durationMins: ps.durationMins,
      description: ps.description,
      rating: ps.rating,
      xpEarned: ps.xpEarned,
      status: ps.status,
      confirmedAt: ps.confirmedAt?.toISOString() ?? null,
      createdAt: ps.createdAt.toISOString(),
      partnerName: partner.name ?? 'Unknown',
      partnerAvatar: partner.image,
      loggedByMe: ps.loggedById === userId,
    };
  });

  return { sessions, totalCount };
}

export async function getSessionStats() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await db.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: {
      xp: true,
      level: true,
      streak: true,
      _count: { select: { pairSessions: true } },
    },
  });

  return {
    totalSessions: user._count.pairSessions,
    totalXp: user.xp,
    currentStreak: user.streak,
    currentLevel: user.level,
    xpToNextLevel: 1000 - (user.xp % 1000),
  };
}
