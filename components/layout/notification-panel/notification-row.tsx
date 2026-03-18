'use client';

import { cn, formatRelativeTime } from '@/lib/utils';

import type { Notification } from '@/types';

import { NOTIFICATION_ICONS } from './icons';

type Props = {
  notification: Notification;
  onRead: (id: string) => void;
};

export function NotificationRow({ notification, onRead }: Props) {
  const Icon = NOTIFICATION_ICONS[notification.type];

  const markRead = () => {
    if (!notification.read) onRead(notification.id);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onMouseEnter={markRead}
      onFocus={markRead}
      aria-label={`${notification.read ? '' : 'Unread: '}${notification.message}`}
      className={cn(
        'flex gap-3 items-start px-4 py-3 border-b border-border border-l-2 cursor-default transition-colors last:border-b-0',
        'hover:bg-surface2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
        notification.read ? 'border-l-transparent' : 'border-l-teal bg-teal-bg',
      )}
    >
      <span className="mt-0.5 text-text-muted" aria-hidden="true">
        <Icon className="w-4 h-4 shrink-0" />
      </span>

      <div className="min-w-0" aria-hidden="true">
        <p
          className={cn(
            'text-[15px] sm:text-[13px] leading-normal',
            notification.read ? 'text-text-dim' : 'text-foreground',
          )}
        >
          {notification.message}
        </p>
        <time
          dateTime={notification.createdAt}
          className="text-[14px] sm:text-[12px] text-text-muted mt-0.5 block"
        >
          {formatRelativeTime(notification.createdAt)}
        </time>
      </div>
    </div>
  );
}
