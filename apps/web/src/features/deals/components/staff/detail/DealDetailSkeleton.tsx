import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading skeleton matching StaffDealDetailPage layout.
 */
export function StaffDealDetailSkeleton() {
  return (
    <div className="max-w-[1200px] mx-auto w-full flex flex-col gap-6">
      <Skeleton className="h-4 w-44" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-6 w-96" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-10 w-80" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 flex flex-col gap-4">
          <Skeleton className="w-full aspect-[4/3] rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
        <Skeleton className="lg:col-span-7 h-96 rounded-xl" />
      </div>
    </div>
  );
}
