'use client';

import { useState } from 'react';

import { useMatches } from '@/hooks/use-matches';

import type { MatchFilters } from '@/lib/validations/filters';

import { DiscoverBrowser } from './discover-browser';

const DEFAULT_FILTERS: MatchFilters = {
  experience: 'ALL',
  timezone: 'ALL',
  goal: 'ALL',
};

export function DiscoverPageClient() {
  const [filters, setFilters] = useState<MatchFilters>(DEFAULT_FILTERS);
  const {
    data,
    isFetching,
    isPlaceholderData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useMatches(filters);

  const matches = data?.pages.flatMap((p) => p.matches) ?? [];
  const totalCount = data?.pages.at(-1)?.totalCount ?? 0;

  return (
    <DiscoverBrowser
      matches={matches}
      totalCount={totalCount}
      filters={filters}
      onFiltersChange={setFilters}
      onLoadMore={fetchNextPage}
      hasNextPage={hasNextPage ?? false}
      isFetchingNextPage={isFetchingNextPage}
      isContentLoading={!data || (isPlaceholderData && isFetching)}
    />
  );
}
