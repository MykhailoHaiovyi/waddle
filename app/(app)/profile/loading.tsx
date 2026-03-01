import { Skeleton } from '@/components/ui/skeleton';

export default function ProfileLoading() {
  return (
    <div className="max-w-4xl">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Skeleton className="h-200 rounded-xl" />
        <Skeleton className="h-50 rounded-xl" />
      </div>
    </div>
  );
}
