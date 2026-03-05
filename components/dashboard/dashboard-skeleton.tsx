import { Skeleton } from '@/components/ui/skeleton';

export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      {/* Status banner */}
      <Skeleton className="h-15 rounded-lg" />

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2.5 md:gap-4 lg:gap-5">
        <Skeleton className="h-22 rounded-lg" />
        <Skeleton className="h-22 rounded-lg" />
        <Skeleton className="h-22 rounded-lg" />
      </div>

      {/* Two-column grid */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 md:gap-4.5 lg:gap-5">
        {/* Left: streak + activity */}
        <div className="flex flex-col gap-4">
          <Skeleton className="h-35 rounded-lg" />
          <Skeleton className="h-50 rounded-lg" />
        </div>

        {/* Right: matches */}
        <Skeleton className="h-90 rounded-lg" />
      </div>
    </div>
  );
}
