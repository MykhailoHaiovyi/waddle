'use client';

import type { PointerEvent } from 'react';
import { useEffect, useRef } from 'react';

import { useQueryClient } from '@tanstack/react-query';

const HOVER_DEBOUNCE_MS = 80;

type PrefetchConfig = {
  queryKey: readonly unknown[];
  queryFn: () => Promise<unknown>;
  staleTime: number;
};

export function useNavPrefetch(configs: Record<string, PrefetchConfig>) {
  const queryClient = useQueryClient();
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    return () => {
      Object.values(timers.current).forEach(clearTimeout);
    };
  }, []);

  return (id: string) => {
    const config = configs[id];
    if (!config) return {};

    const clear = () => {
      const t = timers.current[id];
      if (!t) return;

      clearTimeout(t);
      delete timers.current[id];
    };

    const shouldPrefetch = () => {
      const state = queryClient.getQueryState(config.queryKey);

      if (!state) return true;

      if (state.fetchStatus === 'fetching') return false;

      const age = Date.now() - state.dataUpdatedAt;

      return age > config.staleTime;
    };

    const doPrefetch = () => {
      if (!shouldPrefetch()) return;

      void queryClient.prefetchQuery({
        queryKey: config.queryKey,
        queryFn: config.queryFn,
        staleTime: config.staleTime,
      });
    };

    const handlePointerEnter = () => {
      clear();

      timers.current[id] = setTimeout(() => {
        doPrefetch();
        clear();
      }, HOVER_DEBOUNCE_MS);
    };

    const handlePointerLeave = (e: PointerEvent<HTMLAnchorElement>) => {
      if (
        e.relatedTarget instanceof Node &&
        e.currentTarget.contains(e.relatedTarget)
      ) {
        return;
      }

      clear();
    };

    return {
      onPointerEnter: handlePointerEnter,
      onPointerLeave: handlePointerLeave,
      onPointerDown: doPrefetch,
    };
  };
}
