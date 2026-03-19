'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';

import { getNotifications } from '@/lib/actions/notifications';

import type { Notification } from '@/types';

import { useNotificationStore } from '@/store/notification-store';

export const notificationsQueryKey = ['notifications'] as const;

export function useNotifications() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const optimisticAllRead = useNotificationStore((s) => s.optimisticAllRead);
  const setOptimisticAllRead = useNotificationStore(
    (s) => s.setOptimisticAllRead,
  );

  const { data: notifications = [] } = useQuery({
    queryKey: notificationsQueryKey,
    queryFn: getNotifications,
    enabled: !!session?.user?.id,
    staleTime: 30 * 1000,
  });

  function markLocalAsRead(id: string) {
    queryClient.setQueryData(
      notificationsQueryKey,
      (old: Notification[] = []) =>
        old.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  }

  function markAllLocalAsRead() {
    setOptimisticAllRead(true);
    queryClient.setQueryData(
      notificationsQueryKey,
      (old: Notification[] = []) => old.map((n) => ({ ...n, read: true })),
    );
  }

  const unreadCount = optimisticAllRead
    ? 0
    : notifications.filter((n) => !n.read).length;

  return { notifications, unreadCount, markLocalAsRead, markAllLocalAsRead };
}
