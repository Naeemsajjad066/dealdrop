import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading skeleton matching the two-column CheckoutPage layout.
 */
export function CheckoutSkeleton() {
  return (
    <div className="flex flex-col-reverse lg:flex-row gap-8 lg:gap-12">
      <div className="flex-[7] flex flex-col gap-4">
        <Skeleton className="h-6 w-40" />
        <div className="flex gap-3">
          <Skeleton className="w-20 h-20 rounded-lg shrink-0" />
          <div className="flex-1 flex flex-col gap-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-20 w-full rounded-lg" />
      </div>
      <div className="flex-[5]">
        <div className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-4">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    </div>
  );
}
