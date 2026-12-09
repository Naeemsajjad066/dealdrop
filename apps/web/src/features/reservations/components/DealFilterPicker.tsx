import { ArrowRight } from 'lucide-react';
import { SearchInput } from '@/components/common/SearchInput';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import type { Deal } from '@/features/deals/api';
import { getShortDealId } from '@/features/deals/staffUtils';

interface DealFilterPickerProps {
  query: string;
  onQueryChange: (q: string) => void;
  deals: Deal[];
  loading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  onSelectDeal: (dealId: string) => void;
  onViewAll: () => void;
}

export function DealFilterPicker({
  query,
  onQueryChange,
  deals,
  loading,
  isError,
  error,
  onRetry,
  onSelectDeal,
  onViewAll,
}: DealFilterPickerProps) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Reservations"
        description="Select a deal to view its reservations, or view all reservations."
        action={
          <Button type="button" variant="primary" size="md" onClick={onViewAll}>
            All reservations
          </Button>
        }
      />

      <SearchInput
        value={query}
        onChange={onQueryChange}
        placeholder="Filter deals..."
        ariaLabel="Filter deals by title"
        clearAriaLabel="Clear deal filter"
        className="max-w-xs"
      />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState error={error} onRetry={onRetry} className="py-8" />
      ) : deals.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface px-4">
          <EmptyState
            title={query ? 'No matching deals' : 'No deals found'}
            description={
              query
                ? `No deals matched "${query}".`
                : 'Create a deal first, or view all reservations.'
            }
            action={
              query ? (
                <Button type="button" variant="secondary" size="sm" onClick={() => onQueryChange('')}>
                  Clear filter
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {deals.map((d) => {
            const sold = d.confirmedUnits ?? Math.max(0, d.initialStock - d.availableStock);
            const held = d.heldUnits ?? 0;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDeal(d.id)}
                className="group text-left rounded-lg border border-border bg-surface p-3.5 flex items-center gap-3 hover:border-border-strong hover:bg-surface-subtle/40 transition-colors focus-visible:outline-2 focus-visible:outline-accent cursor-pointer"
              >
                {d.imageUrl ? (
                  <img
                    src={d.imageUrl}
                    alt=""
                    aria-hidden="true"
                    className="w-12 h-12 rounded-md border border-border object-cover shrink-0 bg-surface-subtle"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-md border border-border bg-surface-subtle shrink-0" />
                )}
                <div className="flex-1 min-w-0 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <DealStatusBadge status={d.status} />
                    <span className="text-[11px] font-mono text-text-subtle">
                      #{getShortDealId(d.id)}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-text truncate group-hover:text-accent transition-colors">
                    {d.title}
                  </p>
                  <p className="text-xs text-text-muted tabular">
                    {sold} sold{held > 0 ? ` · ${held} held` : ''} · {d.availableStock} left
                  </p>
                </div>
                <ArrowRight
                  className="h-4 w-4 text-text-subtle group-hover:text-text group-hover:translate-x-0.5 transition-all shrink-0"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
