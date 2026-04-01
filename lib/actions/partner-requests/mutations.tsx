'use server';

import { after } from 'next/server';

import { enqueueMatchScoreJob } from '@/lib/actions/match-scores';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { appUrl } from '@/lib/emails/config';
import { sendEmail } from '@/lib/emails/send-email';
import { PartnerRequestAcceptedEmail } from '@/lib/emails/templates/partner-request-accepted';
import { PartnerRequestReceivedEmail } from '@/lib/emails/templates/partner-request-received';
import { createNotification } from '@/lib/notifications';
import { activePartnershipFilter } from '@/lib/partnerships';

import type { PartnerRequestErrorCode } from '@/types';

class PartnerRequestError extends Error {
  constructor(
    message: string,
    public readonly code: PartnerRequestErrorCode,
  ) {
    super(message);
  }
}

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

  const newIsLooking = count < user.maxPartners;

  await db.user.update({
    where: { id: userId },
    data: { isLooking: newIsLooking },
  });

  if (newIsLooking) {
    await enqueueMatchScoreJob(userId);
  }
}

/**
 * Core logic: create a partner request from senderId → receiverId.
 * If a reverse pending request exists, auto-matches both users.
 */
async function createPartnerRequest(senderId: string, receiverId: string) {
  const [senderUser, receiverUser, senderCount, receiverCount] =
    await Promise.all([
      db.user.findUnique({
        where: { id: senderId },
        select: { name: true, maxPartners: true },
      }),
      db.user.findUnique({
        where: { id: receiverId },
        select: { name: true, maxPartners: true },
      }),
      db.partnership.count({ where: activePartnershipFilter(senderId) }),
      db.partnership.count({ where: activePartnershipFilter(receiverId) }),
    ]);

  if (senderCount >= (senderUser?.maxPartners ?? 2)) {
    throw new PartnerRequestError(
      'You have reached the maximum number of active partners.',
      'SENDER_AT_MAX_PARTNERS',
    );
  }
  if (receiverCount >= (receiverUser?.maxPartners ?? 2)) {
    throw new PartnerRequestError(
      'This user has reached the maximum number of active partners.',
      'RECEIVER_AT_MAX_PARTNERS',
    );
  }

  const senderName = senderUser?.name ?? 'Someone';
  const receiverName = receiverUser?.name ?? 'Someone';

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

    const newPartnership = await db.partnership.upsert({
      where: {
        user1Id_user2Id: {
          user1Id: reverseRequest.senderId,
          user2Id: reverseRequest.receiverId,
        },
      },
      update: { status: 'ACTIVE', startedAt: new Date(), endedAt: null },
      create: {
        user1Id: reverseRequest.senderId,
        user2Id: reverseRequest.receiverId,
        status: 'ACTIVE',
      },
    });

    await Promise.all([syncIsLooking(senderId), syncIsLooking(receiverId)]);
    await Promise.all([
      createNotification(
        senderId,
        'REQUEST_ACCEPTED',
        `You were automatically matched with ${receiverName}!`,
        newPartnership.id,
      ),
      createNotification(
        receiverId,
        'REQUEST_ACCEPTED',
        `You were automatically matched with ${senderName}!`,
        newPartnership.id,
      ),
    ]);

    after(async () => {
      try {
        await Promise.all([
          sendEmail({
            recipientId: senderId,
            subject: `${receiverName} is now your partner on PairWaddle!`,
            template: (
              <PartnerRequestAcceptedEmail
                acceptorName={receiverName}
                appUrl={appUrl}
              />
            ),
          }),
          sendEmail({
            recipientId: receiverId,
            subject: `${senderName} is now your partner on PairWaddle!`,
            template: (
              <PartnerRequestAcceptedEmail
                acceptorName={senderName}
                appUrl={appUrl}
              />
            ),
          }),
        ]);
      } catch (err) {
        console.error('[email] partner-request-accepted:', err);
      }
    });

    return { success: true, autoMatched: true };
  }

  const newRequest = await db.partnerRequest.upsert({
    where: {
      senderId_receiverId: { senderId, receiverId },
    },
    update: { status: 'PENDING', createdAt: new Date() },
    create: { senderId, receiverId, status: 'PENDING' },
  });

  await createNotification(
    receiverId,
    'REQUEST_SENT',
    `${senderName} wants to pair with you`,
    newRequest?.id,
  );

  after(async () => {
    try {
      await sendEmail({
        recipientId: receiverId,
        subject: `${senderName} sent you a partner request on PairWaddle`,
        template: (
          <PartnerRequestReceivedEmail
            senderName={senderName}
            appUrl={appUrl}
          />
        ),
      });
    } catch (err) {
      console.error('[email] partner-request-received:', err);
    }
  });

  return { success: true };
}

export async function sendPartnerRequest(receiverId: string) {
  const session = await auth();

  if (!session?.user?.id) {
    return { error: 'Unauthorized', code: 'UNAUTHORIZED' as const };
  }

  if (session.user.id === receiverId) {
    return {
      error: 'Cannot send a request to yourself',
      code: 'SELF_REQUEST' as const,
    };
  }

  try {
    return await createPartnerRequest(session.user.id, receiverId);
  } catch (err) {
    if (err instanceof PartnerRequestError) {
      return { error: err.message, code: err.code };
    }
    return {
      error: 'Failed to send partner request',
      code: 'UNKNOWN' as const,
    };
  }
}

export async function simulateIncomingRequest(senderId: string) {
  if (process.env.NODE_ENV !== 'development') {
    return { error: 'Not available', code: 'UNKNOWN' as const };
  }

  const session = await auth();

  if (!session?.user?.id) {
    return { error: 'Unauthorized', code: 'UNAUTHORIZED' as const };
  }

  try {
    return await createPartnerRequest(senderId, session.user.id);
  } catch (err) {
    if (err instanceof PartnerRequestError) {
      return { error: err.message, code: err.code };
    }
    return { error: 'Failed to simulate request', code: 'UNKNOWN' as const };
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
