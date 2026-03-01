import { Skeleton } from '@/components/ui/skeleton';

function FieldSkeleton({ width = 'w-full' }: { width?: string }) {
  return (
    <div className="mb-4">
      <Skeleton className="mb-1.5 h-3 w-24" />
      <Skeleton className={`h-9 ${width}`} />
    </div>
  );
}

export default function ProfileLoading() {
  return (
    <div className="max-w-4xl">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Profile form card */}
        <div className="space-y-5">
          <div className="rounded-lg border border-border bg-surface p-5">
            {/* Avatar + level */}
            <div className="mb-5 flex items-center gap-4">
              <Skeleton className="h-16 w-16 rounded-full" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            </div>

            {/* Display name */}
            <FieldSkeleton />

            {/* Bio */}
            <div className="mb-4">
              <Skeleton className="mb-1.5 h-3 w-44" />
              <Skeleton className="h-20 w-full" />
            </div>

            {/* Experience level */}
            <FieldSkeleton />

            {/* Goals — 2x2 grid */}
            <div className="mb-4">
              <Skeleton className="mb-1.5 h-3 w-12" />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Skeleton className="h-11 rounded-lg" />
                <Skeleton className="h-11 rounded-lg" />
                <Skeleton className="h-11 rounded-lg" />
                <Skeleton className="h-11 rounded-lg" />
              </div>
            </div>

            {/* Tech stack */}
            <div className="mb-4">
              <Skeleton className="mb-1.5 h-3 w-20" />
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton
                    key={i}
                    className="h-8 rounded-full"
                    style={{ width: `${60 + (i % 3) * 20}px` }}
                  />
                ))}
              </div>
            </div>

            {/* Timezone */}
            <FieldSkeleton />

            {/* Contact preference */}
            <FieldSkeleton />

            {/* Looking for partner switch */}
            <div className="flex items-center justify-between border-t border-border pt-4">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-5 w-9 rounded-full" />
            </div>
          </div>

          {/* Save button */}
          <Skeleton className="h-9 w-28 rounded-md" />
        </div>

        {/* Preferences card */}
        <div className="space-y-5">
          <div className="rounded-lg border border-border bg-surface p-5">
            <Skeleton className="mb-3 h-3 w-16" />

            {/* GitHub account row */}
            <div className="mb-4 flex items-center gap-3 rounded-md border border-border bg-surface2 px-3 py-2.5">
              <Skeleton className="h-5 w-5 rounded" />
              <div className="flex flex-col gap-1">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>

            {/* Logout + Delete buttons */}
            <div className="space-y-2">
              <Skeleton className="h-9 w-full rounded-md" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
