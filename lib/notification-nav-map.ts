import type { NotificationType } from '@prisma/client';

export const notificationNavMap: Record<NotificationType, string> = {
  REQUEST_SENT: '/matches',
  REQUEST_ACCEPTED: '/partner',
  REQUEST_DECLINED: '/matches',
  PARTNERSHIP_ENDED: '/matches',
  SESSION_LOGGED: '/sessions',
  SESSION_CONFIRMATION_REQUEST: '/sessions',
  SESSION_CONFIRMED: '/sessions',
  SESSION_REJECTED: '/sessions',
  BADGE_EARNED: '/achievements',
  STREAK_NUDGE: '/sessions',
};
