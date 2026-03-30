import webpush from 'web-push';

import { db } from '@/lib/db';

const { VAPID_EMAIL, NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } =
  process.env;
if (!VAPID_EMAIL || !NEXT_PUBLIC_VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
  console.warn(
    '[web-push] Missing VAPID env vars — push notifications disabled. Check .env.example',
  );
} else {
  webpush.setVapidDetails(
    VAPID_EMAIL,
    NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY,
  );
}

interface PushPayload {
  title: string;
  body: string;
  tag: string;
  url: string;
  icon?: string;
}

export async function sendPushNotification(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: PushPayload,
): Promise<void> {
  try {
    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      JSON.stringify(payload),
    );
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'statusCode' in err &&
      ((err as { statusCode: number }).statusCode === 410 ||
        (err as { statusCode: number }).statusCode === 404)
    ) {
      // Subscription expired — lazily clean up
      await db.pushSubscription.deleteMany({
        where: { endpoint: subscription.endpoint },
      });
    } else {
      console.error('[web-push] sendNotification failed:', err);
    }
  }
}
