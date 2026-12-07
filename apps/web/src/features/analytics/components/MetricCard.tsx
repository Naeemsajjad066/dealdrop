/**
 * Single analytics metric card.
 * Shows a large tabular primary value, label, and optional sub-label.
 * design.md 8.1 (card) + 5 (typography) · frontend-requirements.md 7.15
 */
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

type Variant = 'neutral' | 'success' | 'danger' | 'warning';

interface MetricCardProps {
  label: string;
  value: string | number;
  subLabel?: string;
  variant?: Variant;
  loading?: boolean;
  /** When true the card is visually muted (e.g. waitlistConversions = 0). */
  muted?: boolean;
}

const VALUE_COLORS: Record<Variant, string> = {
  neutral: 'text-text',
  success: 'text-success',
  danger:  'text-danger',
  warning: 'text-warning',
};

export function MetricCard({
  label,
  value,
  subLabel,
  variant = 'neutral',
  loading,
  muted,
}: MetricCardProps) {
  if (loading) {
    return (
      <div className="rounded-lg border border-border bg-surface p-4 flex flex-col gap-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-16" />
        <Skeleton className="h-3 w-20" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-surface p-4 flex flex-col gap-1',
        muted && 'opacity-40',
      )}
    >
      <p className="text-xs font-medium text-text-muted uppercase tracking-wide">
        {label}
      </p>
      <p className={cn('text-2xl font-semibold tabular', VALUE_COLORS[variant])}>
        {value}
      </p>
      {subLabel && (
        <p className="text-xs text-text-subtle">{subLabel}</p>
      )}
    </div>
  );
}
