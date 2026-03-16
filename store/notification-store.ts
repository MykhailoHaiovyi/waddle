import type { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';

import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Notification } from '@/types';

const supabase = createSupabaseBrowserClient();

// Channel state lives outside Zustand — no need to expose internals
let activeChannel: RealtimeChannel | null = null;
let subscribedUserId: string | null = null;

interface NotificationStore {
  optimisticAllRead: boolean;
  setOptimisticAllRead: (v: boolean) => void;
  subscribeRealtime: (userId: string, accessToken: string | undefined, onInsert: (n: Notification) => void) => Promise<void>;
  unsubscribeRealtime: () => void;
}

export const useNotificationStore = create<NotificationStore>((set) => ({
  optimisticAllRead: false,
  setOptimisticAllRead: (v) => set({ optimisticAllRead: v }),

  subscribeRealtime: (userId, accessToken, onInsert) => {
    if (subscribedUserId === userId) return Promise.resolve();
    subscribedUserId = userId;

    if (activeChannel) {
      supabase.removeChannel(activeChannel);
      activeChannel = null;
    }

    // setAuth stores the token synchronously — do not await, otherwise the
    // WebSocket reconnects before the channel is created and causes a mismatch error
    if (accessToken) {
      supabase.realtime.setAuth(accessToken);
    }

    activeChannel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'Notification',
          filter: `userId=eq.${userId}`,
        },
        (payload) => {
          onInsert(payload.new as Notification);
        },
      )
      .subscribe((status, err) => {
        if (process.env.NODE_ENV === 'development') {
          console.log('[Notifications] Realtime status:', status, err ?? '');
        }
      });

    return Promise.resolve();
  },

  unsubscribeRealtime: () => {
    if (activeChannel) {
      supabase.removeChannel(activeChannel);
      activeChannel = null;
    }
    subscribedUserId = null;
  },
}));
