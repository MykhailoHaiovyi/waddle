import type { QueryClient, QueryKey } from '@tanstack/react-query';

const pendingInvalidations = new Set<string>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

export function scheduleInvalidation(
  keys: readonly QueryKey[],
  queryClient: QueryClient,
) {
  for (const key of keys) {
    pendingInvalidations.add(JSON.stringify(key));
  }
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    for (const serialized of pendingInvalidations) {
      queryClient.invalidateQueries({ queryKey: JSON.parse(serialized) });
    }
    pendingInvalidations.clear();
    flushTimer = null;
  }, 50);
}
