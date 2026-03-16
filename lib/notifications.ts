import type { NotificationType } from '@prisma/client';

import { db } from '@/lib/db';

export async function createNotification(
  userId: string,
  type: NotificationType,
  message: string,
  relatedId?: string,
): Promise<void> {
  await db.notification.create({
    data: { userId, type, message, relatedId },
  });
}
