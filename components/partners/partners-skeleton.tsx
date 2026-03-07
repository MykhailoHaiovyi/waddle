import { Skeleton } from '@/components/ui/skeleton';

function PartnerCardSkeleton() {
  return (
    <div className="flex flex-col rounded-xl border border-border bg-surface">
      {/* Header */}
      <div className="flex items-start justify-between p-4">
        <div className="flex items-start gap-3">
          <Skeleton className="h-12 w-12 rounded-full shrink-0" />
          <div>
            <Skeleton className="h-4 w-32 mb-1.5" />
            <Skeleton className="h-3 w-44" />
          </div>
        </div>
        <Skeleton className="h-5 w-10" />
      </div>

      {/* Online status */}
      <div className="px-4 pb-3">
        <Skeleton className="h-3 w-20" />
      </div>

      {/* Skills */}
      <div className="flex gap-1.5 px-4 pb-3">
        <Skeleton className="h-5 w-14 rounded-full" />
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-5 w-12 rounded-full" />
      </div>

      <Skeleton className="mx-4 h-px" />

      {/* Stats */}
      <div className="grid grid-cols-3 py-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex flex-col items-center gap-1 px-2">
            <Skeleton className="h-6 w-8" />
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </div>

      <Skeleton className="mx-4 h-px" />

      {/* Bio */}
      <div className="px-4 pt-3 pb-2">
        <Skeleton className="h-3 w-40 mb-2" />
        <Skeleton className="h-3 w-full" />
      </div>

      {/* Contact */}
      <div className="px-4 pt-1 pb-3">
        <Skeleton className="h-3 w-16 mb-2" />
        <Skeleton className="h-3 w-36" />
      </div>

      <Skeleton className="mx-4 h-px" />

      {/* Actions */}
      <div className="flex gap-2 p-4">
        <Skeleton className="h-9 flex-1 rounded-lg" />
        <Skeleton className="h-9 w-16 rounded-lg" />
      </div>
    </div>
  );
}

export function PartnersSkeleton() {
  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-end justify-between">
        <div>
          <Skeleton className="h-3 w-36 mb-2" />
          <Skeleton className="h-9 w-16" />
        </div>
        <Skeleton className="h-8 w-28 rounded-lg" />
      </div>

      {/* Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        <PartnerCardSkeleton />
        <PartnerCardSkeleton />
      </div>
    </div>
  );
}
