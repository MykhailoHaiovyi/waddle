'use client';

import { usePushSubscription } from '@/hooks/use-push-subscription';

export function PushSubscriptionProvider() {
  usePushSubscription();
  return null;
}
