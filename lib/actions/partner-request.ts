'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';

export async function sendPartnerRequest(receiverId: string) {
  const session = await auth();

  if (!session?.user?.id) {
    return { error: 'Unauthorized' };
  }

  if (session.user.id === receiverId) {
    return { error: 'Cannot send a request to yourself' };
  }

  try {
    await db.partnerRequest.upsert({
      where: {
        senderId_receiverId: {
          senderId: session.user.id,
          receiverId,
        },
      },
      update: {
        status: 'PENDING',
        createdAt: new Date(),
      },
      create: {
        senderId: session.user.id,
        receiverId,
        status: 'PENDING',
      },
    });

    revalidatePath('/matches');
    return { success: true };
  } catch {
    return { error: 'Failed to send partner request' };
  }
}
