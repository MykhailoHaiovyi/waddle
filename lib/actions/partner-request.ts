'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { computeMatchScore } from '@/lib/matching';

import type { IncomingRequest } from '@/types';

export async function syncIsLooking(userId: string): Promise<void> {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const [user, count] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { maxPartners: true },
    }),
    db.partnership.count({
      where: {
        status: 'ACTIVE',
        OR: [{ user1Id: userId }, { user2Id: userId }],
        NOT: {
          AND: [
            { startedAt: { lte: sevenDaysAgo } },
            { sessions: { none: { createdAt: { gte: sevenDaysAgo } } } },
          ],
        },
      },
    }),
  ]);

  if (!user) return;

  await db.user.update({
    where: { id: userId },
    data: { isLooking: count < user.maxPartners },
  });
}

/**
 * Core logic: create a partner request from senderId → receiverId.
 * If a reverse pending request exists, auto-matches both users.
 */
async function createPartnerRequest(senderId: string, receiverId: string) {
  // Check if the receiver already sent a pending request → auto-match
  const reverseRequest = await db.partnerRequest.findUnique({
    where: {
      senderId_receiverId: { senderId: receiverId, receiverId: senderId },
      status: 'PENDING',
    },
  });

  if (reverseRequest) {
    await db.partnerRequest.update({
      where: { id: reverseRequest.id },
      data: { status: 'ACCEPTED' },
    });

    await db.partnerRequest.upsert({
      where: {
        senderId_receiverId: { senderId, receiverId },
      },
      update: { status: 'ACCEPTED', createdAt: new Date() },
      create: { senderId, receiverId, status: 'ACCEPTED' },
    });

    await db.partnership.create({
      data: {
        user1Id: reverseRequest.senderId,
        user2Id: reverseRequest.receiverId,
        status: 'ACTIVE',
      },
    });

    await Promise.all([syncIsLooking(senderId), syncIsLooking(receiverId)]);

    // TODO: create notifications for both users (auto-match counts as accepted)
    // db.notification.createMany({ data: [
    //   { userId: senderId, type: 'REQUEST_ACCEPTED', message: 'Your partner request was automatically matched!' },
    //   { userId: receiverId, type: 'REQUEST_ACCEPTED', message: 'You were automatically matched with a new partner!' },
    // ]});

    return { success: true, autoMatched: true };
  }

  await db.partnerRequest.upsert({
    where: {
      senderId_receiverId: { senderId, receiverId },
    },
    update: { status: 'PENDING', createdAt: new Date() },
    create: { senderId, receiverId, status: 'PENDING' },
  });

  // TODO: notify the receiver that they have a new partner request
  // db.notification.create({ data: { userId: receiverId, type: 'REQUEST_RECEIVED', message: 'You have a new partner request!' } });
  // Note: 'REQUEST_RECEIVED' must be added to NotificationType in types/index.ts and prisma/schema.prisma

  return { success: true };
}

export async function sendPartnerRequest(receiverId: string) {
  const session = await auth();

  if (!session?.user?.id) {
    return { error: 'Unauthorized' };
  }

  if (session.user.id === receiverId) {
    return { error: 'Cannot send a request to yourself' };
  }

  try {
    const result = await createPartnerRequest(session.user.id, receiverId);
    return result;
  } catch {
    return { error: 'Failed to send partner request' };
  }
}

export async function simulateIncomingRequest(senderId: string) {
  const session = await auth();

  if (!session?.user?.id) {
    return { error: 'Unauthorized' };
  }

  try {
    const result = await createPartnerRequest(senderId, session.user.id);
    return result;
  } catch {
    return { error: 'Failed to simulate request' };
  }
}

export async function getIncomingRequests(): Promise<IncomingRequest[]> {
  const session = await auth();
  if (!session?.user?.id) return [];

  const viewerId = session.user.id;

  const [viewer, requests] = await Promise.all([
    db.user.findUnique({
      where: { id: viewerId },
      include: { skills: true, goals: true },
    }),
    db.partnerRequest.findMany({
      where: { receiverId: viewerId, status: 'PENDING' },
      include: {
        sender: {
          include: {
            skills: { include: { skill: true } },
            goals: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  if (!viewer) return [];

  const result: IncomingRequest[] = requests.map((r) => ({
    id: r.id,
    matchScore: computeMatchScore(
      {
        skills: viewer.skills,
        goals: viewer.goals,
        timezone: viewer.timezone ?? 'UTC',
        experience: viewer.experience,
      },
      {
        skills: r.sender.skills,
        goals: r.sender.goals,
        timezone: r.sender.timezone ?? 'UTC',
        experience: r.sender.experience,
      },
    ),
    sender: {
      id: r.sender.id,
      name: r.sender.name,
      avatar: r.sender.avatar,
      city: r.sender.city,
      timezone: r.sender.timezone,
      experience: r.sender.experience,
      skills: r.sender.skills.map((s) => ({ skill: { name: s.skill.name } })),
    },
  }));

  return JSON.parse(JSON.stringify(result)) as IncomingRequest[];
}

export async function getIncomingRequestCount(): Promise<number> {
  const session = await auth();
  if (!session?.user?.id) return 0;

  return db.partnerRequest.count({
    where: { receiverId: session.user.id, status: 'PENDING' },
  });
}

export async function respondToRequest(
  requestId: string,
  action: 'ACCEPTED' | 'DECLINED',
) {
  const session = await auth();

  if (!session?.user?.id) {
    return { error: 'Unauthorized' };
  }

  try {
    const request = await db.partnerRequest.findUnique({
      where: { id: requestId },
    });

    if (!request || request.receiverId !== session.user.id) {
      return { error: 'Request not found' };
    }

    if (request.status !== 'PENDING') {
      return { error: 'Request already handled' };
    }

    await db.partnerRequest.update({
      where: { id: requestId },
      data: { status: action },
    });

    if (action === 'ACCEPTED') {
      await db.partnership.create({
        data: {
          user1Id: request.senderId,
          user2Id: request.receiverId,
          requestId,
          status: 'ACTIVE',
        },
      });

      await Promise.all([
        syncIsLooking(request.senderId),
        syncIsLooking(request.receiverId),
      ]);
    }

    return { success: true };
  } catch {
    return { error: 'Failed to respond to request' };
  }
}

export async function removePartner(partnerId: string) {
  const session = await auth();

  if (!session?.user?.id) {
    return { error: 'Unauthorized' };
  }

  const userId = session.user.id;

  try {
    const partnership = await db.partnership.findFirst({
      where: {
        OR: [
          { user1Id: userId, user2Id: partnerId },
          { user1Id: partnerId, user2Id: userId },
        ],
      },
    });

    if (!partnership) {
      return { error: 'Partnership not found' };
    }

    await db.partnership.delete({ where: { id: partnership.id } });

    await Promise.all([syncIsLooking(userId), syncIsLooking(partnerId)]);

    return { success: true };
  } catch {
    return { error: 'Failed to remove partner' };
  }
}
