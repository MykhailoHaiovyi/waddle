'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { syncIsLooking } from '@/lib/actions/partner-request';
import { logSession as _logSession } from '@/lib/actions/sessions';
import type { SessionFormData } from '@/types/sessions';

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

  await db.partnership.update({
    where: { id: partnershipId },
    data: { endedAt: new Date() },
  });

  await Promise.all([
    syncIsLooking(partnership.user1Id),
    syncIsLooking(partnership.user2Id),
  ]);

  revalidatePath('/partner');
  return { success: true };
}

export async function logSession(data: SessionFormData) {
  const result = await _logSession(data);
  revalidatePath('/partner');
  revalidatePath('/sessions');
  return result;
}
