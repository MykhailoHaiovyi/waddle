'use client';

import { MatchCardSkeleton } from '@/components/matches/match-card-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

import { useMatches } from '@/hooks/use-matches';

import { DiscoverBrowser } from './discover-browser';

function DiscoverSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-45 rounded-md" />
        <Skeleton className="h-9 w-65 rounded-md" />
        <Skeleton className="h-9 w-50 rounded-md" />
      </div>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <MatchCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export function DiscoverPageClient() {
  const { data: matches, isLoading } = useMatches();

  if (isLoading) return <DiscoverSkeleton />;
  if (!matches) return null;

  return <DiscoverBrowser matches={matches} />;
}
