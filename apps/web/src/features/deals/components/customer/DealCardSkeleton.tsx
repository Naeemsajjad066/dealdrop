import { Skeleton } from '@/components/ui/skeleton';

export function DealCardSkeleton() {
  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      {/* 4:3 image area */}
      <Skeleton className="w-full aspect-[4/3]" />
      <div className="p-4 flex flex-col gap-2">
        <Skeleton className="h-4 w-16" />        {/* badge */}
        <Skeleton className="h-5 w-full" />       {/* title */}
        <Skeleton className="h-4 w-3/4" />        {/* title line 2 */}
        <Skeleton className="h-4 w-1/2 mt-1" />   {/* price */}
        <Skeleton className="h-1 w-full mt-2" />   {/* stock bar */}
        <Skeleton className="h-3 w-20" />          {/* stock label */}
      </div>
    </div>
  );
}
