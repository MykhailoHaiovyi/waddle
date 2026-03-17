'use server';

import type { SessionType } from '@prisma/client';
import { DateTime } from 'luxon';

import { awardBadgesForUser } from '@/lib/actions/achievements';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { createNotification } from '@/lib/notifications';
import { activePartnershipFilter } from '@/lib/partnerships';
import { computeSessionGamification } from '@/lib/sessions';
import { sessionSchema } from '@/lib/validations/session';

import type {
  ActivePartner,
  LogSessionResult,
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

  // Verify partnership membership and fetch user in parallel
  const [partnership, user] = await Promise.all([
    db.partnership.findUnique({
      where: { id: partnershipId },
      include: {
        user1: { select: { id: true, name: true, image: true } },
        user2: { select: { id: true, name: true, image: true } },
      },
    }),
    db.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        xp: true,
        level: true,
        streak: true,
        longestStreak: true,
        lastActiveAt: true,
        timezone: true,
      },
    }),
  ]);

  if (
    !partnership ||
    (partnership.user1Id !== userId && partnership.user2Id !== userId)
  ) {
    return { error: 'Unauthorized' };
  }

  const tz = user.timezone ?? 'UTC';
  const todayStart = DateTime.now().setZone(tz).startOf('day').toJSDate();
  const existingSession = await db.pairSession.findFirst({
    where: {
      partnershipId,
      type,
      createdAt: { gte: todayStart },
    },
  });
  if (existingSession) {
    return {
      error:
        'You can log each session type once per day. Try another session type or come back tomorrow.',
    };
  }

  //TODO: we need to add  xp by type and also include rating
  // rating for the future
  const gamification = computeSessionGamification({
    type,
    durationMins,
    currentXp: user.xp,
    currentLevel: user.level,
    currentStreak: user.streak,
    lastActiveAt: user.lastActiveAt,
    timezone: user.timezone,
  });

  const { xpEarned, newXp, newLevel, newStreak } = gamification;

  const result = await db.$transaction(async (tx) => {
    const pairSession = await tx.pairSession.create({
      data: {
        partnershipId,
        loggedById: userId,
        type,
        durationMins,
        description: description || null,
        rating: rating ?? null,
        xpEarned,
      },
    });

    await tx.user.update({
      where: { id: userId },
      data: {
        xp: newXp,
        level: newLevel,
        streak: newStreak,
        longestStreak: Math.max(user.longestStreak, newStreak),
        lastActiveAt: new Date(),
      },
    });

    return pairSession;
  });

  // ── Award badges (fire-and-forget, non-blocking) ───────────
  void (async () => {
    const [totalSessions, typeCounts, firstSession, firstPartnership] =
      await Promise.all([
        db.pairSession.count({ where: { loggedById: userId } }),
        db.pairSession.groupBy({
          by: ['type'],
          where: { loggedById: userId },
          _count: { type: true },
        }),
        db.pairSession.findFirst({
          where: { loggedById: userId },
          orderBy: { createdAt: 'asc' },
          select: { createdAt: true },
        }),
        db.partnership.findFirst({
          where: {
            OR: [{ user1Id: userId }, { user2Id: userId }],
          },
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
  })();

  const partner =
    partnership.user1Id === userId ? partnership.user2 : partnership.user1;
  const actor =
    partnership.user1Id === userId ? partnership.user1 : partnership.user2;
  const sessionTypeLabel = type.toLowerCase().replace('_', ' ');
  await createNotification(
    partner.id,
    'SESSION_LOGGED',
    `${actor.name ?? 'Someone'} logged a ${sessionTypeLabel} session with you`,
    partnershipId,
  );

  return {
    pairSession: {
      id: result.id,
      type: result.type,
      durationMins: result.durationMins,
      description: result.description,
      rating: result.rating,
      xpEarned: result.xpEarned,
      createdAt: result.createdAt.toISOString(),
      partnerName: partner.name ?? 'Unknown',
      partnerAvatar: partner.image,
    },
    xpEarned,
    newXp,
    newLevel,
    newStreak,
    leveledUp: gamification.leveledUp,
  };
}

export async function getSessions(
  limit = 20,
  offset = 0,
): Promise<{ sessions: SessionRow[]; totalCount: number }> {
  const session = await auth();
  if (!session?.user?.id) return { sessions: [], totalCount: 0 };

  const userId = session.user.id;

  const [pairSessions, totalCount] = await Promise.all([
    db.pairSession.findMany({
      where: { loggedById: userId },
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
    db.pairSession.count({ where: { loggedById: userId } }),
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
      createdAt: ps.createdAt.toISOString(),
      partnerName: partner.name ?? 'Unknown',
      partnerAvatar: partner.image,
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
