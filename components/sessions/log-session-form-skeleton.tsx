import { Skeleton } from '@/components/ui/skeleton';

export function LogSessionFormSkeleton() {
  return (
    <div className="rounded-lg border border-border bg-surface p-4.5">
      <Skeleton className="mb-4 h-4 w-28" />

      <Skeleton className="mb-1.5 h-3 w-14" />
      <div className="mb-4 flex flex-wrap gap-2">
        <Skeleton className="h-13 w-32 max-w-[45%] rounded-lg" />
        <Skeleton className="h-13 w-32 max-w-[45%] rounded-lg" />
      </div>

      <Skeleton className="mb-1.5 h-3 w-20" />
      <div className="mb-4 flex flex-wrap gap-2">
        <Skeleton className="h-10 w-24 rounded-lg" />
        <Skeleton className="h-10 w-28 rounded-lg" />
        <Skeleton className="h-10 w-20 rounded-lg" />
        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>

      <Skeleton className="mb-1.5 h-3 w-16" />
      <Skeleton className="mb-4 h-10 w-full rounded-md" />

      <Skeleton className="mb-1.5 h-3 w-36" />
      <Skeleton className="mb-4 h-20 w-full rounded-md" />

      <Skeleton className="mb-1.5 h-3 w-24" />
      <div className="mb-4 flex gap-1.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-5 w-5" />
        ))}
      </div>

      <Skeleton className="h-10 w-full rounded-md" />
    </div>
  );
}
