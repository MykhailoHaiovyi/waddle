'use client';

import { useRequestCount } from '@/hooks/matches/use-requests';
import { usePendingConfirmations } from '@/hooks/sessions/use-sessions';

export function useNavBadges(): Record<string, number> {
  const { data: requestCount = 0 } = useRequestCount();
  const { data: pending = [] } = usePendingConfirmations();

  return {
    discover: requestCount,
    sessions: pending.length,
  };
}
