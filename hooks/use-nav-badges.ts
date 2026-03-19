'use client';

import { useRequestCount } from '@/hooks/use-requests';
import { usePendingConfirmations } from '@/hooks/use-sessions';

export function useNavBadges(): Record<string, number> {
  const { data: requestCount = 0 } = useRequestCount();
  const { data: pending = [] } = usePendingConfirmations();

  return {
    discover: requestCount,
    sessions: pending.length,
  };
}
