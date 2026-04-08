'use server';

import { after } from 'next/server';

import { awardBadgesForUser } from '@/lib/actions/achievements';
import { enqueueMatchScoreJob } from '@/lib/actions/match-scores';
import { syncIsLooking } from '@/lib/actions/partner-requests';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { createNotification } from '@/lib/notifications';
import { NotificationService } from '@/lib/services/notification-service';
import type { Result } from '@/lib/types/result';
import { err, ok } from '@/lib/types/result';

export async function endPartnership(
  partnershipId: string,
): Promise<Result<null>> {
  const session = await auth();
  if (!session?.user?.id) return err('Unauthorized');

  const userId = session.user.id;

  const partnership = await db.partnership.findUnique({
    where: { id: partnershipId },
  });

  if (
    !partnership ||
    (partnership.user1Id !== userId && partnership.user2Id !== userId)
  ) {
    return err('Partnership not found');
  }

  if (partnership.status !== 'ACTIVE') {
    return err('Partnership is not active');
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

  const otherUserId =
    partnership.user1Id === userId ? partnership.user2Id : partnership.user1Id;
  await createNotification(
    otherUserId,
    'PARTNERSHIP_ENDED',
    `${session.user.name ?? 'Someone'} ended your partnership`,
    partnershipId,
  );

  await Promise.all([
    syncIsLooking(partnership.user1Id),
    syncIsLooking(partnership.user2Id),
  ]);

  return ok(null);
}

export async function acceptRequest(requestId: string): Promise<Result<null>> {
  const session = await auth();
  if (!session?.user?.id) return err('Unauthorized');

  const userId = session.user.id;

  const request = await db.partnerRequest.findUnique({
    where: { id: requestId },
    include: {
      sender: { select: { maxPartners: true } },
      receiver: { select: { maxPartners: true } },
    },
  });

  if (!request || request.receiverId !== userId) {
    return err('Request not found');
  }

  if (request.status !== 'PENDING') {
    return err('Request already handled');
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

    const jobsToEnqueue: Promise<unknown>[] = [];
    if (senderCount + 1 < request.sender.maxPartners) {
      jobsToEnqueue.push(enqueueMatchScoreJob(request.senderId));
    }
    if (receiverCount + 1 < request.receiver.maxPartners) {
      jobsToEnqueue.push(enqueueMatchScoreJob(request.receiverId));
    }
    if (jobsToEnqueue.length > 0) await Promise.all(jobsToEnqueue);

    const receiver = await db.user.findUnique({
      where: { id: request.receiverId },
      select: { name: true },
    });
    await createNotification(
      request.senderId,
      'REQUEST_ACCEPTED',
      `${receiver?.name ?? 'Someone'} accepted your partner request`,
      requestId,
    );

    after(() =>
      NotificationService.onPartnerRequestAccepted({
        senderId: request.senderId,
        acceptorName: receiver?.name ?? 'Someone',
      }),
    );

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

    return ok(null);
  } catch (e) {
    if (e instanceof Error && e.message === 'Partnership limit reached') {
      return err(
        'One of you has reached the maximum number of active partners.',
      );
    }
    return err('Failed to accept request');
  }
}

export async function declineRequest(requestId: string): Promise<Result<null>> {
  const session = await auth();
  if (!session?.user?.id) return err('Unauthorized');

  const userId = session.user.id;

  const request = await db.partnerRequest.findUnique({
    where: { id: requestId },
  });

  if (!request || request.receiverId !== userId) {
    return err('Request not found');
  }

  await db.partnerRequest.update({
    where: { id: requestId },
    data: { status: 'DECLINED' },
  });

  await createNotification(
    request.senderId,
    'REQUEST_DECLINED',
    `${session.user.name ?? 'Someone'} declined your partner request`,
    requestId,
  );

  after(() =>
    NotificationService.onPartnerRequestDeclined({
      senderId: request.senderId,
      declinerName: session.user.name ?? 'Someone',
    }),
  );

  return ok(null);
}
