'use client';

import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useNotifications } from '@/hooks/use-notifications';

import { markAllAsRead, markAsRead } from '@/lib/actions/notifications';

import { NotificationRow } from './notification-row';

type Props = {
  onClose: () => void;
};

export function NotificationPanelMobile({ onClose }: Props) {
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
    <div className="fixed inset-0 z-200 bg-[#0c0c0c] flex flex-col">
      <div className="flex items-center h-13.5 border-b border-border shrink-0 px-4">
        <span className="font-dm-mono font-bold text-[13px] text-[#e4e4e8]">
          Notifications
        </span>

        <div className="flex-1" />

        <button
          type="button"
          onClick={handleMarkAllRead}
          className="text-[14px] text-text-muted hover:text-[#e4e4e8] transition-colors mr-3"
        >
          Mark all read
        </button>

        <Button
          variant="outline"
          onClick={onClose}
          aria-label="Close notifications"
          className="w-11 h-11 border-border bg-surface hover:border-border-hv hover:bg-surface2 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4 text-[#e4e4e8]" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-teal [&::-webkit-scrollbar-track]:bg-surface2 [&::-webkit-scrollbar]:w-1.5">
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
    </div>
  );
}
