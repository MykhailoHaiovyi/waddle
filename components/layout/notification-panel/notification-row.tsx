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

  return (
    <li
      onMouseEnter={() => {
        if (!notification.read) onRead(notification.id);
      }}
      className={cn(
        'flex gap-3 items-start px-4 py-3 border-b border-border cursor-default transition-colors last:border-b-0',
        'hover:bg-surface2',
        !notification.read && 'bg-[rgba(110,206,200,0.04)]',
      )}
    >
      <span className="mt-0.5 text-text-muted">
        <Icon className="w-4 h-4 shrink-0" />
      </span>

      <div className="min-w-0">
        <p className="text-[15px] sm:text-[13px] leading-normal text-text-dim">
          {notification.message}
        </p>
        <p className="text-[14px] sm:text-[12px] text-text-muted mt-0.5">
          {formatRelativeTime(notification.createdAt)}
        </p>
      </div>
    </li>
  );
}
