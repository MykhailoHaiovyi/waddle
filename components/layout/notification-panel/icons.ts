import {
  Flame,
  Handshake,
  Trophy,
  UserMinus,
  UserPlus,
  UserX,
  Zap,
} from 'lucide-react';

import type { NotificationType } from '@/types';

export const NOTIFICATION_ICONS: Record<NotificationType, React.ElementType> = {
  REQUEST_SENT: UserPlus,
  REQUEST_ACCEPTED: Handshake,
  REQUEST_DECLINED: UserX,
  PARTNERSHIP_ENDED: UserMinus,
  SESSION_LOGGED: Zap,
  BADGE_EARNED: Trophy,
  STREAK_NUDGE: Flame,
};
