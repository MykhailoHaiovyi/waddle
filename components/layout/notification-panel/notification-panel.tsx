'use client';

import * as PopoverPrimitive from '@radix-ui/react-popover';

import { PopoverContent } from '@/components/ui/popover';

import { useNotifications } from '@/hooks/use-notifications';

import { markAllAsRead, markAsRead } from '@/lib/actions/notifications';

import { NotificationRow } from './notification-row';

export function NotificationPanelDesktop() {
  const { notifications, markLocalAsRead, markAllLocalAsRead } =
    useNotifications();

  async function handleMarkAllRead() {
    markAllLocalAsRead();
    await markAllAsRead();
  }

  async function handleMarkRead(id: string) {
    markLocalAsRead(id);
    await markAsRead(id);
  }

  return (
    <PopoverContent
      align="end"
      sideOffset={8}
      className="p-0 w-77.5 max-w-[calc(100vw-2rem)]"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <span className="font-dm-mono font-bold text-[13px] text-[#e4e4e8]">
          Notifications
        </span>
        <PopoverPrimitive.Close asChild>
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="text-[11px] text-text-muted hover:text-[#e4e4e8] transition-colors"
          >
            Mark all read
          </button>
        </PopoverPrimitive.Close>
      </div>

      <ul className="max-h-90 overflow-y-auto">
        {notifications.length === 0 ? (
          <li className="px-4 py-6 text-center text-[12px] text-text-muted">
            No notifications yet
          </li>
        ) : (
          notifications.map((n) => (
            <NotificationRow
              key={n.id}
              notification={n}
              onRead={handleMarkRead}
            />
          ))
        )}
      </ul>
    </PopoverContent>
  );
}
