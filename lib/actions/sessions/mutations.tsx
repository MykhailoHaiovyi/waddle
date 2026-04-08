'use server';

import { after } from 'next/server';

import type { SessionType } from '@prisma/client';

import { awardBadgesForUser } from '@/lib/actions/achievements';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { createNotification } from '@/lib/notifications';
import { NotificationService } from '@/lib/services/notification-service';
import { calculateXpEarned, computeSessionGamification } from '@/lib/sessions';
import type { Result } from '@/lib/types/result';
import { err, ok } from '@/lib/types/result';
import { sessionSchema } from '@/lib/validations/session';

import type { LogSessionResult, SessionFormData } from '@/types/sessions';

export async function logSession(
  data: SessionFormData,
): Promise<Result<LogSessionResult>> {
  const session = await auth();
  if (!session?.user?.id) return err('Unauthorized');

  const parsed = sessionSchema.safeParse(data);
  if (!parsed.success) {
    return err(parsed.error.issues[0]?.message ?? 'Invalid data');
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
    return err('Unauthorized');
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
  const sessionTypeLabel = type.toLowerCase().replace(/_/g, ' ');
  await createNotification(
    partner.id,
    'SESSION_CONFIRMATION_REQUEST',
    `${actor.name ?? 'Someone'} logged a ${sessionTypeLabel} session — please confirm`,
    pairSession.id,
  );

  after(() =>
    NotificationService.onSessionLogged({
      partnerId: partner.id,
      actorName: actor.name ?? 'Someone',
      type,
      durationMins,
    }),
  );

  return ok({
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
  });
}

export async function confirmSession(
  sessionId: string,
): Promise<Result<{ xpEarned: number; newLevel: number; leveledUp: boolean }>> {
  const session = await auth();
  if (!session?.user?.id) return err('Unauthorized');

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

  if (!pairSession) return err('Session not found');
  if (pairSession.loggedById === userId)
    return err('Cannot confirm your own session');

  const { partnership } = pairSession;
  if (partnership.user1Id !== userId && partnership.user2Id !== userId) {
    return err('Unauthorized');
  }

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

  if (!confirmed) return err('Session is not pending');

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
    `Your ${type.toLowerCase().replace(/_/g, ' ')} session was confirmed! +${xpEarned} XP`,
    sessionId,
  );

  after(() =>
    NotificationService.onSessionConfirmed({
      loggerId: logger.id,
      confirmerName: session.user.name ?? 'Your partner',
      type,
      xpEarned,
    }),
  );

  return ok({
    xpEarned: confirmerGamification.xpEarned,
    newLevel: confirmerGamification.newLevel,
    leveledUp: confirmerGamification.leveledUp,
  });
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

export async function rejectSession(sessionId: string): Promise<Result<null>> {
  const session = await auth();
  if (!session?.user?.id) return err('Unauthorized');

  const userId = session.user.id;

  const pairSession = await db.pairSession.findUnique({
    where: { id: sessionId },
    include: {
      partnership: {
        select: { user1Id: true, user2Id: true },
      },
    },
  });

  if (!pairSession) return err('Session not found');
  if (pairSession.loggedById === userId)
    return err('Cannot reject your own session');

  const { partnership } = pairSession;
  if (partnership.user1Id !== userId && partnership.user2Id !== userId) {
    return err('Unauthorized');
  }

  // Atomic: guards against concurrent reject/confirm on the same session.
  const { count } = await db.pairSession.updateMany({
    where: { id: sessionId, status: 'PENDING' },
    data: { status: 'REJECTED' },
  });

  if (count === 0) return err('Session is not pending');

  const sessionTypeLabel = pairSession.type.toLowerCase().replace(/_/g, ' ');
  await createNotification(
    pairSession.loggedById,
    'SESSION_REJECTED',
    `Your ${sessionTypeLabel} session was marked as not accurate by your partner`,
    sessionId,
  );

  after(() =>
    NotificationService.onSessionRejected({
      loggerId: pairSession.loggedById,
      type: pairSession.type,
    }),
  );

  return ok(null);
}
