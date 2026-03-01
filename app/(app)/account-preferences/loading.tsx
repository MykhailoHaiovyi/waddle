import { Skeleton } from '@/components/ui/skeleton';

export default function AccountPreferencesLoading() {
  return (
    <div className="max-w-4xl">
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
  );
}
