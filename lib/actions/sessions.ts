'use server';

import { DateTime } from 'luxon';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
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
    where: {
      OR: [{ user1Id: userId }, { user2Id: userId }],
      endedAt: null,
    },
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

  // Verify partnership membership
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

  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      xp: true,
      level: true,
      streak: true,
      lastActiveAt: true,
      timezone: true,
    },
  });

  const xpEarned = durationMins;

  // Streak calculation using user's timezone
  const tz = user.timezone ?? 'UTC';
  const today = DateTime.now().setZone(tz).startOf('day');
  const lastActive = user.lastActiveAt
    ? DateTime.fromJSDate(user.lastActiveAt).setZone(tz).startOf('day')
    : null;
  const diffDays = lastActive ? today.diff(lastActive, 'days').days : null;

  let newStreak: number;
  if (diffDays === 0)
    newStreak = user.streak; // already logged today
  else if (diffDays === 1)
    newStreak = user.streak + 1; // consecutive day
  else newStreak = 1; // gap or first session

  const newXp = user.xp + xpEarned;
  const newLevel = Math.floor(newXp / 1000) + 1;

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
        lastActiveAt: new Date(),
      },
    });

    return pairSession;
  });

  const partner =
    partnership.user1Id === userId ? partnership.user2 : partnership.user1;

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
    leveledUp: newLevel > user.level,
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
