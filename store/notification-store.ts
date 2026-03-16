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
  subscribeRealtime: (userId: string, onInsert: (n: Notification) => void) => void;
  unsubscribeRealtime: () => void;
}

export const useNotificationStore = create<NotificationStore>((set) => ({
  optimisticAllRead: false,
  setOptimisticAllRead: (v) => set({ optimisticAllRead: v }),

  subscribeRealtime: (userId, onInsert) => {
    if (subscribedUserId === userId) return;

    if (activeChannel) {
      supabase.removeChannel(activeChannel);
    }

    activeChannel = supabase
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'Notification' },
        (payload) => {
          const n = payload.new as Notification;
          if (n.userId !== userId) return;
          onInsert(n);
        },
      )
      .subscribe((status, err) => {
        if (process.env.NODE_ENV === 'development') {
          console.log('[Notifications] Realtime status:', status, err ?? '');
        }
      });

    subscribedUserId = userId;
  },

  unsubscribeRealtime: () => {
    if (activeChannel) {
      supabase.removeChannel(activeChannel);
      activeChannel = null;
    }
    subscribedUserId = null;
  },
}));
