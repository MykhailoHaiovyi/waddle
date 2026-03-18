'use server';

import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { createNotification } from '@/lib/notifications';
import { calculateXpEarned } from '@/lib/sessions';

export async function simulatePartnerSession(): Promise<
  { ok: true } | { error: string }
> {
  if (process.env.NODE_ENV !== 'development') {
    return { error: 'Only available in development' };
  }

  const session = await auth();
  if (!session?.user?.id) return { error: 'Unauthorized' };

  const userId = session.user.id;

  const partnership = await db.partnership.findFirst({
    where: {
      status: 'ACTIVE',
      OR: [{ user1Id: userId }, { user2Id: userId }],
    },
    include: {
      user1: { select: { id: true, name: true } },
      user2: { select: { id: true, name: true } },
    },
  });

  if (!partnership) return { error: 'No active partnership found' };

  const partnerUser =
    partnership.user1Id === userId ? partnership.user2 : partnership.user1;
  const partnerId = partnerUser.id;
  const partnerName = partnerUser.name ?? 'Your partner';

  const type = 'CHECKIN';
  const durationMins = 30;
  const xpEarned = calculateXpEarned(durationMins, type);

  const pairSession = await db.pairSession.create({
    data: {
      partnershipId: partnership.id,
      loggedById: partnerId,
      type,
      durationMins,
      description: '[DEV] Simulated partner session',
      xpEarned,
      status: 'PENDING',
    },
  });

  await createNotification(
    userId,
    'SESSION_CONFIRMATION_REQUEST',
    `${partnerName} logged a check-in session with you`,
    pairSession.id,
  );

  return { ok: true };
}
