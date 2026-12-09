import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading skeleton matching the 2-column customer DealDetailPage layout.
 */
export function DealDetailSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-4 w-48" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-6">
          <Skeleton className="w-full aspect-[4/3] rounded-xl" />
        </div>
        <div className="lg:col-span-6 flex flex-col">
          <Skeleton className="h-6 w-20 rounded-md" />
          <Skeleton className="h-8 w-3/4 mt-3" />
          <Skeleton className="h-4 w-full mt-2.5" />
          <Skeleton className="h-4 w-2/3 mt-1.5" />

          <div className="mt-6 pt-5 border-t border-border flex items-baseline gap-3">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-6 w-16 rounded-md" />
          </div>

          <Skeleton className="h-14 w-full rounded-xl mt-5" />

          <div className="mt-6 pt-5 border-t border-border flex flex-col gap-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
