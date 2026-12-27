'use client';

import type { PointerEvent } from 'react';
import { useEffect, useRef } from 'react';

import { useQueryClient } from '@tanstack/react-query';

const HOVER_DEBOUNCE_MS = 80;

export type PrefetchConfig =
  | {
      type?: 'query';
      queryKey: readonly unknown[];
      queryFn: () => Promise<unknown>;
      staleTime: number;
    }
  | {
      type: 'infiniteQuery';
      queryKey: readonly unknown[];
      queryFn: (ctx: { pageParam: unknown }) => Promise<unknown>;
      staleTime: number;
      initialPageParam: unknown;
      getNextPageParam: (lastPage: never, allPages: never[]) => unknown;
    };

export function useNavPrefetch(
  configs: Record<string, PrefetchConfig | PrefetchConfig[]>,
) {
  const queryClient = useQueryClient();
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    return () => {
      Object.values(timers.current).forEach(clearTimeout);
    };
  }, []);

  return (id: string) => {
    const raw = configs[id];
    if (!raw) return {};

    const configList = Array.isArray(raw) ? raw : [raw];

    const clear = () => {
      const t = timers.current[id];
      if (!t) return;

      clearTimeout(t);
      delete timers.current[id];
    };

    const doPrefetch = () => {
      for (const cfg of configList) {
        const state = queryClient.getQueryState(cfg.queryKey);

        if (state?.fetchStatus === 'fetching') continue;

        const age = state
          ? Date.now() - state.dataUpdatedAt
          : Number.POSITIVE_INFINITY;
        if (age <= cfg.staleTime) continue;

        if (cfg.type === 'infiniteQuery') {
          void queryClient.prefetchInfiniteQuery({
            queryKey: cfg.queryKey,
            queryFn: cfg.queryFn,
            staleTime: cfg.staleTime,
            initialPageParam: cfg.initialPageParam,
            getNextPageParam: cfg.getNextPageParam as (
              lastPage: unknown,
              allPages: unknown[],
            ) => unknown,
          });
        } else {
          void queryClient.prefetchQuery({
            queryKey: cfg.queryKey,
            queryFn: cfg.queryFn,
            staleTime: cfg.staleTime,
          });
        }
      }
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
