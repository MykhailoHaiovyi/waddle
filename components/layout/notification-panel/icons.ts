import {
  Check,
  Clock,
  Flame,
  Handshake,
  Trophy,
  UserMinus,
  UserPlus,
  UserX,
  X,
  Zap,
} from 'lucide-react';

import type { NotificationType } from '@/types';

export const NOTIFICATION_ICONS: Record<NotificationType, React.ElementType> = {
  REQUEST_SENT: UserPlus,
  REQUEST_ACCEPTED: Handshake,
  REQUEST_DECLINED: UserX,
  PARTNERSHIP_ENDED: UserMinus,
  SESSION_LOGGED: Zap,
  SESSION_CONFIRMATION_REQUEST: Clock,
  SESSION_CONFIRMED: Check,
  SESSION_REJECTED: X,
  BADGE_EARNED: Trophy,
  STREAK_NUDGE: Flame,
};
