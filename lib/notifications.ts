import { after } from 'next/server';

import type { NotificationType } from '@prisma/client';

import { db } from '@/lib/db';
import { notificationNavMap } from '@/lib/notification-nav-map';
import { sendPushNotification } from '@/lib/web-push';

export async function createNotification(
  userId: string,
  type: NotificationType,
  message: string,
  relatedId?: string,
): Promise<void> {
  await db.notification.create({
    data: { userId, type, message, relatedId },
  });

  after(async () => {
    const subs = await db.pushSubscription.findMany({ where: { userId } });
    await Promise.allSettled(
      subs.map((sub) =>
        sendPushNotification(sub, {
          title: 'PairWaddle',
          body: message,
          tag: type,
          url: notificationNavMap[type] ?? '/dashboard',
        }),
      ),
    );
  });
}

