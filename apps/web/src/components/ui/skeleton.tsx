import { cn } from '@/lib/cn';

/**
 * Skeleton — static fill with opacity pulse, no moving gradient.
 * Respects prefers-reduced-motion (handled globally in index.css).
 */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-sm)] bg-navy-100 motion-safe:animate-pulse',
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
