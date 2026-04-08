'use client';

import { useTransition } from 'react';

import * as PopoverPrimitive from '@radix-ui/react-popover';

import { Button } from '@/components/ui/button';
import { PopoverContent } from '@/components/ui/popover';

import { useNotifications } from '@/hooks/notifications/use-notifications';

import { markAllAsRead, markAsRead } from '@/lib/actions/notifications';

import { NotificationRow } from './notification-row';

export function NotificationPanelDesktop() {
  const { notifications, unreadCount, markLocalAsRead, markAllLocalAsRead } =
    useNotifications();
  const [isPending, startTransition] = useTransition();

  function handleMarkAllRead() {
    if (unreadCount === 0) return;
    markAllLocalAsRead();
    startTransition(async () => {
      await markAllAsRead();
    });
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
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || isPending}
            className="h-auto p-0 text-[14px] text-text-muted hover:text-[#e4e4e8] hover:bg-transparent disabled:opacity-40 transition-colors"
          >
            Mark all read
          </Button>
        </PopoverPrimitive.Close>
      </div>

      <div className="max-h-90 overflow-y-auto [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-teal [&::-webkit-scrollbar-track]:bg-surface2 [&::-webkit-scrollbar]:w-1.5">
        {notifications.length === 0 ? (
          <p className="px-4 py-6 text-center text-[12px] text-text-muted">
            No notifications yet
          </p>
        ) : (
          notifications.map((n) => (
            <NotificationRow
              key={n.id}
              notification={n}
              onRead={handleMarkRead}
            />
          ))
        )}
      </div>
    </PopoverContent>
  );
}
