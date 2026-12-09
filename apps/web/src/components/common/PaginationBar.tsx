import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  /** Optional item noun appended after total count, e.g. "deals" -> "Showing 1–20 of 42 deals". */
  itemLabel?: string;
  /** Prefix "Showing " before the range (default true when itemLabel is set, or configurable). */
  showPrefix?: boolean;
  className?: string;
}

/**
 * Shared server-side pagination summary and Prev/Next controls.
 */
export function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel,
  showPrefix = true,
  className,
}: PaginationBarProps) {
  if (totalItems <= 0) return null;

  const startIdx = (page - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, page * pageSize);

  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1',
        className,
      )}
    >
      <p className="text-xs text-text-muted tabular">
        {showPrefix ? 'Showing ' : ''}
        {startIdx}–{endIdx} of {totalItems}
        {itemLabel ? ` ${itemLabel}` : ''}
      </p>

      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="gap-1"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Previous
          </Button>
          <span className="text-xs text-text-muted tabular px-1">
            Page {page} of {totalPages}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="gap-1"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}
