import { MatchCardSkeleton } from '@/components/matches/match-card-skeleton';
import { Skeleton } from '@/components/ui/skeleton';

export default function DiscoverLoading() {
  return (
    <div className="flex flex-col gap-4">
      {/* Filter bar */}
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-9 w-45 rounded-md" />
        <Skeleton className="h-9 w-65 rounded-md" />
        <Skeleton className="h-9 w-50 rounded-md" />
      </div>

      {/* Cards */}
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <MatchCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
