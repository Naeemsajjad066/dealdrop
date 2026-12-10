import { Skeleton } from '@/components/ui/skeleton';

export function DealCardSkeleton() {
  return (
    <div className="flex flex-col h-full rounded-xl border border-border bg-surface overflow-hidden">
      {/* 16:10 image area */}
      <Skeleton className="w-full aspect-[16/10] rounded-none border-b border-border/60" />
      <div className="p-4 sm:p-5 flex-1 flex flex-col gap-3.5">
        <Skeleton className="h-5 w-3/4" />       {/* title */}
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-5 w-28" />      {/* price */}
          <Skeleton className="h-4 w-14" />      {/* discount */}
        </div>
        <div className="mt-auto pt-3 border-t border-border/70 flex items-center justify-between">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-3 w-12" />
        </div>
      </div>
    </div>
  );
}
