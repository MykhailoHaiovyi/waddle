'use server';

import { awardBadgesForUser } from '@/lib/actions/achievements';
import { syncIsLooking } from '@/lib/actions/partner-request';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { computeMatchScore } from '@/lib/matching';
import { activePartnershipFilter, computeStreak } from '@/lib/partnerships';

import type { MyPartnersData, PartnerCardData } from '@/types';

export async function getMyPartners(): Promise<MyPartnersData> {
  const session = await auth();
  if (!session?.user?.id) return { partners: [], maxPartners: 2 };

  const userId = session.user.id;

  const [viewer, partnerships] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      include: { skills: true, goals: true },
    }),
    db.partnership.findMany({
      where: activePartnershipFilter(userId),
      include: {
        user1: {
          include: { skills: { include: { skill: true } }, goals: true },
        },
        user2: {
          include: { skills: { include: { skill: true } }, goals: true },
        },
        sessions: { select: { createdAt: true } },
      },
    }),
  ]);

  if (!viewer) return { partners: [], maxPartners: 2 };

  const partners: PartnerCardData[] = partnerships
    .map((p) => {
      const partner = p.user1Id === userId ? p.user2 : p.user1;
      const matchScore = computeMatchScore(
        {
          skills: viewer.skills,
          goals: viewer.goals,
          timezone: viewer.timezone ?? 'UTC',
          experience: viewer.experience,
        },
        {
          skills: partner.skills,
          goals: partner.goals,
          timezone: partner.timezone ?? 'UTC',
          experience: partner.experience,
        },
      );

      const sessionDates = p.sessions.map((s) => s.createdAt);
      const daysTogether = Math.floor(
        (Date.now() - p.startedAt.getTime()) / (1000 * 60 * 60 * 24),
      );

      return {
        partnershipId: p.id,
        partner: {
          id: partner.id,
          name: partner.name,
          avatar: partner.avatar ?? partner.image,
          timezone: partner.timezone,
          experience: partner.experience,
          bio: partner.bio,
          contactInfo: partner.contactInfo,
          skills: partner.skills.map((s) => s.skill.name),
          lastActiveAt: partner.lastActiveAt?.toISOString() ?? null,
        },
        sessionCount: sessionDates.length,
        daysTogether,
        streakCurrent: computeStreak(sessionDates),
        matchScore,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  return JSON.parse(
    JSON.stringify({ partners, maxPartners: viewer.maxPartners }),
  ) as MyPartnersData;
}

export async function endPartnership(partnershipId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const userId = session.user.id;

  const partnership = await db.partnership.findUnique({
    where: { id: partnershipId },
  });

  if (
    !partnership ||
    (partnership.user1Id !== userId && partnership.user2Id !== userId)
  ) {
    return { error: 'Partnership not found' };
  }

  await db.$transaction([
    db.partnership.update({
      where: { id: partnershipId },
      data: { status: 'ENDED', endedAt: new Date() },
    }),
    ...(partnership.requestId
      ? [
          db.partnerRequest.update({
            where: { id: partnership.requestId, status: 'ACCEPTED' },
            data: { status: 'EXPIRED' },
          }),
        ]
      : []),
  ]);

  // TODO: notify the other party that the partnership was ended
  // const otherUserId = partnership.user1Id === userId ? partnership.user2Id : partnership.user1Id;
  // db.notification.create({ data: { userId: otherUserId, type: 'PARTNERSHIP_ENDED', message: '...' } });
  // Note: 'PARTNERSHIP_ENDED' must be added to NotificationType in types/index.ts and prisma/schema.prisma

  await Promise.all([
    syncIsLooking(partnership.user1Id),
    syncIsLooking(partnership.user2Id),
  ]);

  return { success: true };
}

export async function acceptRequest(requestId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const userId = session.user.id;

  const request = await db.partnerRequest.findUnique({
    where: { id: requestId },
    include: {
      sender: { select: { maxPartners: true } },
      receiver: { select: { maxPartners: true } },
    },
  });

  if (!request || request.receiverId !== userId) {
    return { error: 'Request not found' };
  }

  if (request.status !== 'PENDING') {
    return { error: 'Request already handled' };
  }

  try {
    let senderCount = 0;
    let receiverCount = 0;

    await db.$transaction(async (tx) => {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const activeFilter = (uid: string) => ({
        status: 'ACTIVE' as const,
        OR: [{ user1Id: uid }, { user2Id: uid }],
        NOT: {
          AND: [
            { startedAt: { lte: sevenDaysAgo } },
            { sessions: { none: { createdAt: { gte: sevenDaysAgo } } } },
          ],
        },
      });

      [senderCount, receiverCount] = await Promise.all([
        tx.partnership.count({ where: activeFilter(request.senderId) }),
        tx.partnership.count({ where: activeFilter(request.receiverId) }),
      ]);

      if (
        senderCount >= request.sender.maxPartners ||
        receiverCount >= request.receiver.maxPartners
      ) {
        throw new Error('Partnership limit reached');
      }

      await tx.partnerRequest.update({
        where: { id: requestId },
        data: { status: 'ACCEPTED' },
      });

      await tx.partnership.upsert({
        where: {
          user1Id_user2Id: {
            user1Id: request.senderId,
            user2Id: request.receiverId,
          },
        },
        update: {
          status: 'ACTIVE',
          startedAt: new Date(),
          endedAt: null,
          requestId,
        },
        create: {
          user1Id: request.senderId,
          user2Id: request.receiverId,
          requestId,
          status: 'ACTIVE',
        },
      });
    });

    await Promise.all([
      db.user.update({
        where: { id: request.senderId },
        data: { isLooking: senderCount + 1 < request.sender.maxPartners },
      }),
      db.user.update({
        where: { id: request.receiverId },
        data: { isLooking: receiverCount + 1 < request.receiver.maxPartners },
      }),
    ]);

    // TODO: create notifications for both users
    // db.notification.createMany({ data: [
    //   { userId: request.senderId, type: 'REQUEST_ACCEPTED', message: 'Your partner request was accepted!' },
    //   { userId: request.receiverId, type: 'REQUEST_ACCEPTED', message: 'You accepted a new partner request.' },
    // ]});

    // ── Award partnership badges for both users ────────────
    const partnershipCheckList = ['first-match', 'duo'];
    const basePartnershipContext = {
      totalSessions: 0,
      sessionsByType: {},
      newStreak: 0,
      newLevel: 0,
      firstSessionCreatedAt: null,
      firstPartnershipStartedAt: null,
      hasCompleteBio: false,
      skillCount: 0,
      goalCount: 0,
    };

    void Promise.all([
      awardBadgesForUser(request.senderId, partnershipCheckList, {
        ...basePartnershipContext,
        activePartnershipCount: senderCount + 1,
      }),
      awardBadgesForUser(request.receiverId, partnershipCheckList, {
        ...basePartnershipContext,
        activePartnershipCount: receiverCount + 1,
      }),
    ]);

    return { success: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to accept request';
    return { error: message };
  }
}

export async function declineRequest(requestId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const userId = session.user.id;

  const request = await db.partnerRequest.findUnique({
    where: { id: requestId },
  });

  if (!request || request.receiverId !== userId) {
    return { error: 'Request not found' };
  }

  await db.partnerRequest.update({
    where: { id: requestId },
    data: { status: 'DECLINED' },
  });

  return { success: true };
}
