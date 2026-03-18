import type { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';

import { supabaseBrowser as supabase } from '@/lib/supabase/browser-client';

type RoomName = 'partners' | 'matching';
const channels: Partial<Record<RoomName, RealtimeChannel>> = {};

function recomputeIds(): Set<string> {
  const ids = new Set<string>();
  for (const ch of Object.values(channels)) {
    if (!ch) continue;
    for (const key of Object.keys(ch.presenceState())) ids.add(key);
  }
  return ids;
}

interface PresenceStore {
  onlineUserIds: Set<string>;
  joinRoom: (room: RoomName, userId: string) => void;
  leaveRoom: (room: RoomName) => void;
}

export const usePresenceStore = create<PresenceStore>((set) => ({
  onlineUserIds: new Set(),

  joinRoom: (room, userId) => {
    if (channels[room]) return;
    const ch = supabase
      .channel(`presence:${room}`, { config: { presence: { key: userId } } })
      .on('presence', { event: 'sync' }, () => set({ onlineUserIds: recomputeIds() }))
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') await ch.track({ userId, onlineAt: Date.now() });
      });
    channels[room] = ch;
  },

  leaveRoom: (room) => {
    const ch = channels[room];
    if (ch) {
      supabase.removeChannel(ch);
      delete channels[room];
    }
    set({ onlineUserIds: recomputeIds() });
  },
}));
