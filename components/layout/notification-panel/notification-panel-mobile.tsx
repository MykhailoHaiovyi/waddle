'use client';

import { useTransition } from 'react';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useNotifications } from '@/hooks/notifications/use-notifications';

import { markAllAsRead, markAsRead } from '@/lib/actions/notifications';

import { NotificationRow } from './notification-row';

type Props = {
  open: boolean;
  onClose: () => void;
};

export function NotificationPanelMobile({ open, onClose }: Props) {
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
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-199 bg-black/40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-200" />

        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-200 bg-[#0c0c0c] flex flex-col duration-300 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:slide-in-from-top data-[state=closed]:slide-out-to-top"
        >
          <DialogPrimitive.Title className="sr-only">
            Notifications
          </DialogPrimitive.Title>

          {/* Safe area spacer — fills status bar height in PWA */}
          <div className="h-(--safe-top) shrink-0" />

          <div className="flex items-center h-13.5 border-b border-border shrink-0 px-4">
            <span className="font-dm-mono font-bold text-[13px] text-[#e4e4e8]">
              Notifications
            </span>

            <div className="flex-1" />

            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0 || isPending}
              className="h-auto p-0 text-[14px] text-text-muted hover:text-[#e4e4e8] hover:bg-transparent disabled:opacity-40 transition-colors mr-3"
            >
              Mark all read
            </Button>

            <DialogPrimitive.Close asChild>
              <Button
                variant="outline"
                aria-label="Close notifications"
                className="w-11 h-11 border-border bg-surface hover:border-border-hv hover:bg-surface2 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4 text-[#e4e4e8]" />
              </Button>
            </DialogPrimitive.Close>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain pb-(--safe-bottom) [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-teal [&::-webkit-scrollbar-track]:bg-surface2 [&::-webkit-scrollbar]:w-1.5">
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
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
