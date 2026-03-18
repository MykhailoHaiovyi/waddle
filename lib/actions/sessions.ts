'use server';

import type { SessionType } from '@prisma/client';

import { awardBadgesForUser } from '@/lib/actions/achievements';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { createNotification } from '@/lib/notifications';
import { activePartnershipFilter } from '@/lib/partnerships';
import { calculateXpEarned, computeSessionGamification } from '@/lib/sessions';
import { sessionSchema } from '@/lib/validations/session';

import type {
  ActivePartner,
  ConfirmSessionResult,
  LogSessionResult,
  PendingConfirmation,
  SessionFormData,
  SessionRow,
} from '@/types/sessions';

export async function getActivePartners(): Promise<ActivePartner[]> {
  const session = await auth();
  if (!session?.user?.id) return [];

  const userId = session.user.id;

  const partnerships = await db.partnership.findMany({
    where: activePartnershipFilter(userId),
    include: {
      user1: { select: { id: true, name: true, image: true } },
      user2: { select: { id: true, name: true, image: true } },
    },
  });

  return partnerships.map((p) => {
    const partner = p.user1Id === userId ? p.user2 : p.user1;
    return {
      partnershipId: p.id,
      partnerId: partner.id,
      partnerName: partner.name ?? 'Unknown',
      partnerAvatar: partner.image,
    };
  });
}

export async function logSession(
  data: SessionFormData,
): Promise<LogSessionResult | { error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const parsed = sessionSchema.safeParse(data);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid data' };
  }

  const userId = session.user.id;
  const { partnershipId, type, durationMins, description, rating } =
    parsed.data;

  const partnership = await db.partnership.findUnique({
    where: { id: partnershipId },
    include: {
      user1: { select: { id: true, name: true, image: true } },
      user2: { select: { id: true, name: true, image: true } },
    },
  });

  if (
    !partnership ||
    (partnership.user1Id !== userId && partnership.user2Id !== userId)
  ) {
    return { error: 'Unauthorized' };
  }

  const previewXpEarned = calculateXpEarned(durationMins, type);

  const pairSession = await db.pairSession.create({
    data: {
      partnershipId,
      loggedById: userId,
      type,
      durationMins,
      description: description || null,
      rating: rating ?? null,
      xpEarned: previewXpEarned,
      status: 'PENDING',
    },
  });

  const partner =
    partnership.user1Id === userId ? partnership.user2 : partnership.user1;
  const actor =
    partnership.user1Id === userId ? partnership.user1 : partnership.user2;
  const sessionTypeLabel = type.toLowerCase().replace('_', ' ');
  await createNotification(
    partner.id,
    'SESSION_CONFIRMATION_REQUEST',
    `${actor.name ?? 'Someone'} logged a ${sessionTypeLabel} session — please confirm`,
    pairSession.id,
  );

  return {
    pairSession: {
      id: pairSession.id,
      type: pairSession.type,
      durationMins: pairSession.durationMins,
      description: pairSession.description,
      rating: pairSession.rating,
      xpEarned: pairSession.xpEarned,
      status: pairSession.status,
      confirmedAt: pairSession.confirmedAt?.toISOString() ?? null,
      createdAt: pairSession.createdAt.toISOString(),
      partnerName: partner.name ?? 'Unknown',
      partnerAvatar: partner.image,
      loggedByMe: true,
    },
    previewXpEarned,
  };
}

export async function confirmSession(
  sessionId: string,
): Promise<ConfirmSessionResult> {
  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const userId = session.user.id;

  const pairSession = await db.pairSession.findUnique({
    where: { id: sessionId },
    include: {
      partnership: {
        include: {
          user1: { select: { id: true } },
          user2: { select: { id: true } },
        },
      },
      loggedBy: {
        select: {
          id: true,
          xp: true,
          level: true,
          streak: true,
          longestStreak: true,
          lastActiveAt: true,
          timezone: true,
        },
      },
    },
  });

  if (!pairSession) return { error: 'Session not found' };
  if (pairSession.loggedById === userId)
    return { error: 'Cannot confirm your own session' };

  const { partnership } = pairSession;
  if (partnership.user1Id !== userId && partnership.user2Id !== userId) {
    return { error: 'Unauthorized' };
  }

  // Fetch confirmer's gamification data
  const confirmer = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      xp: true,
      level: true,
      streak: true,
      longestStreak: true,
      lastActiveAt: true,
      timezone: true,
    },
  });

  const logger = pairSession.loggedBy;
  const { type, durationMins, xpEarned } = pairSession;

  const loggerGamification = computeSessionGamification({
    type,
    durationMins,
    currentXp: logger.xp,
    currentLevel: logger.level,
    currentStreak: logger.streak,
    lastActiveAt: logger.lastActiveAt,
    timezone: logger.timezone,
  });

  const confirmerGamification = computeSessionGamification({
    type,
    durationMins,
    currentXp: confirmer.xp,
    currentLevel: confirmer.level,
    currentStreak: confirmer.streak,
    lastActiveAt: confirmer.lastActiveAt,
    timezone: confirmer.timezone,
  });

  const now = new Date();

  // Atomic: updateMany guards against concurrent confirms — if count === 0, a
  // parallel request already handled this session and we must not award XP again.
  const confirmed = await db.$transaction(async (tx) => {
    const { count } = await tx.pairSession.updateMany({
      where: { id: sessionId, status: 'PENDING' },
      data: { status: 'CONFIRMED', confirmedAt: now },
    });

    if (count === 0) return false;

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
      where: { id: userId },
      data: {
        xp: confirmerGamification.newXp,
        level: confirmerGamification.newLevel,
        streak: confirmerGamification.newStreak,
        longestStreak: Math.max(
          confirmer.longestStreak,
          confirmerGamification.newStreak,
        ),
        lastActiveAt: now,
      },
    });

    return true;
  });

  if (!confirmed) return { error: 'Session is not pending' };

  // Award badges for both users (awaited so they complete before response)
  await Promise.all([
    awardBadgesForUserAfterConfirm(
      logger.id,
      loggerGamification.newStreak,
      loggerGamification.newLevel,
    ),
    awardBadgesForUserAfterConfirm(
      userId,
      confirmerGamification.newStreak,
      confirmerGamification.newLevel,
    ),
  ]);

  await createNotification(
    logger.id,
    'SESSION_CONFIRMED',
    `Your ${type.toLowerCase().replace('_', ' ')} session was confirmed! +${xpEarned} XP`,
    sessionId,
  );

  return {
    ok: true,
    xpEarned: confirmerGamification.xpEarned,
    newLevel: confirmerGamification.newLevel,
    leveledUp: confirmerGamification.leveledUp,
  };
}

async function awardBadgesForUserAfterConfirm(
  userId: string,
  newStreak: number,
  newLevel: number,
): Promise<void> {
  const confirmedInPartnership = {
    status: 'CONFIRMED' as const,
    partnership: { OR: [{ user1Id: userId }, { user2Id: userId }] },
  };

  const [totalSessions, typeCounts, firstSession, firstPartnership] =
    await Promise.all([
      db.pairSession.count({ where: confirmedInPartnership }),
      db.pairSession.groupBy({
        by: ['type'],
        where: confirmedInPartnership,
        _count: { type: true },
      }),
      db.pairSession.findFirst({
        where: confirmedInPartnership,
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
      db.partnership.findFirst({
        where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
        orderBy: { startedAt: 'asc' },
        select: { startedAt: true },
      }),
    ]);

  const sessionsByType = Object.fromEntries(
    typeCounts.map((r) => [r.type, r._count.type]),
  ) as Partial<Record<SessionType, number>>;

  await awardBadgesForUser(
    userId,
    [
      'first-session',
      'fast-start',
      'connected',
      'dedicated',
      'centurion',
      'reviewer',
      'teacher',
      'pair-pro',
      'on-fire',
      'committed',
      'unstoppable',
      'level-5',
      'level-10',
      'level-20',
    ],
    {
      totalSessions,
      sessionsByType,
      newStreak,
      newLevel,
      firstSessionCreatedAt: firstSession?.createdAt ?? null,
      firstPartnershipStartedAt: firstPartnership?.startedAt ?? null,
      activePartnershipCount: 0,
      hasCompleteBio: false,
      skillCount: 0,
      goalCount: 0,
    },
  );
}

export async function rejectSession(
  sessionId: string,
): Promise<{ ok: true } | { error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const userId = session.user.id;

  const pairSession = await db.pairSession.findUnique({
    where: { id: sessionId },
    include: {
      partnership: {
        select: { user1Id: true, user2Id: true },
      },
    },
  });

  if (!pairSession) return { error: 'Session not found' };
  if (pairSession.loggedById === userId)
    return { error: 'Cannot reject your own session' };

  const { partnership } = pairSession;
  if (partnership.user1Id !== userId && partnership.user2Id !== userId) {
    return { error: 'Unauthorized' };
  }

  // Atomic: guards against concurrent reject/confirm on the same session.
  const { count } = await db.pairSession.updateMany({
    where: { id: sessionId, status: 'PENDING' },
    data: { status: 'REJECTED' },
  });

  if (count === 0) return { error: 'Session is not pending' };

  const sessionTypeLabel = pairSession.type.toLowerCase().replace('_', ' ');
  await createNotification(
    pairSession.loggedById,
    'SESSION_REJECTED',
    `Your ${sessionTypeLabel} session was marked as not accurate by your partner`,
    sessionId,
  );

  return { ok: true };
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
