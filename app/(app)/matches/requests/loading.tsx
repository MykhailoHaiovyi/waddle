import { MatchCardSkeleton } from '@/components/matches/match-card-skeleton';

export default function RequestsLoading() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 3 }, (_, i) => (
        <MatchCardSkeleton key={i} />
      ))}
    </div>
  );
}
