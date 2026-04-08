'use client';

import { useEffect } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';

import { scheduleInvalidation } from '@/lib/invalidation-batcher';
import { NOTIFICATION_QUERY_MAP } from '@/lib/notification-query-map';

import type { Notification } from '@/types';

import { useNotificationStore } from '@/store/notification-store';

import { notificationsQueryKey } from '@/hooks/notifications/use-notifications';

/** Call this once from a persistently-mounted component (e.g. Topbar).
 *  It owns the realtime subscription lifecycle so transient components
 *  (notification panels) can safely unmount without dropping the connection.
 */
export function useNotificationsSubscription() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const setOptimisticAllRead = useNotificationStore(
    (s) => s.setOptimisticAllRead,
  );
  const subscribeRealtime = useNotificationStore((s) => s.subscribeRealtime);
  const unsubscribeRealtime = useNotificationStore(
    (s) => s.unsubscribeRealtime,
  );

  useEffect(() => {
    if (!session?.user?.id) {
      unsubscribeRealtime();
      return;
    }

    const onNotification = (notification: Notification) => {
      queryClient.setQueryData(
        notificationsQueryKey,
        (old: Notification[] = []) => [notification, ...old],
      );
      setOptimisticAllRead(false);

      const keys = NOTIFICATION_QUERY_MAP[notification.type];
      if (keys?.length) {
        scheduleInvalidation(keys, queryClient);
      }
    };

    subscribeRealtime(
      session.user.id,
      session.user.supabaseAccessToken,
      onNotification,
    );

    function handlePageHide() {
      unsubscribeRealtime();
    }
    function handlePageShow(e: PageTransitionEvent) {
      if (e.persisted && session?.user?.id) {
        subscribeRealtime(
          session.user.id,
          session.user.supabaseAccessToken,
          onNotification,
        );
      }
    }

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      unsubscribeRealtime();
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [
    session?.user?.id,
    subscribeRealtime,
    unsubscribeRealtime,
    queryClient,
    setOptimisticAllRead,
  ]);
}
