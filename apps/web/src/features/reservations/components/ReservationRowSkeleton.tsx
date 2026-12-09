import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading skeleton matching ReservationRow layout.
 */
export function ReservationRowSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-surface p-3.5 sm:p-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <Skeleton className="w-24 sm:w-28 aspect-[4/3] rounded-lg shrink-0" />
          <div className="flex-1 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20 rounded" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3.5 w-40" />
          </div>
        </div>
        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/70">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-9 w-28 rounded-md" />
        </div>
      </div>
    </div>
  );
}
