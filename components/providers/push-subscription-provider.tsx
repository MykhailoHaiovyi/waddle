'use client';

import { usePushSubscription } from '@/hooks/ui/use-push-subscription';

export function PushSubscriptionProvider() {
  usePushSubscription();
  return null;
}
