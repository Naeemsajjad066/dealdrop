import { type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Skeleton } from './skeleton';
import { EmptyState } from './empty-state';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
  sortKey?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  getRowKey: (row: T) => string;
  loading?: boolean;
  skeletonRows?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  onRowClick?: (row: T) => void;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  onSortChange?: (sortKey: string) => void;
  className?: string;
}

const SKELETON_WIDTHS = ['w-3/4', 'w-1/2', 'w-1/3', 'w-2/3', 'w-1/4', 'w-1/2'];
function getSkeletonWidth(colIndex: number) {
  return SKELETON_WIDTHS[colIndex % SKELETON_WIDTHS.length];
}

function DataTable<T>({
  columns,
  data,
  getRowKey,
  loading,
  skeletonRows = 5,
  emptyTitle = 'No results',
  emptyDescription,
  emptyAction,
  onRowClick,
  sortBy,
  sortDir,
  onSortChange,
  className,
}: DataTableProps<T>) {
  return (
    <div
      className={cn(
        'w-full overflow-x-auto rounded-[var(--radius-lg)] border border-divider bg-surface',
        className,
      )}
    >
      <table className="w-full text-sm border-collapse">
        {/* Header — navy-700 background, gypsum text */}
        <thead className="sticky top-0 z-10 bg-navy-700">
          <tr className="border-b border-navy-600">
            {columns.map((col) => {
              const isSortable = Boolean(col.sortKey && onSortChange);
              const isSorted = isSortable && sortBy === col.sortKey;
              const ariaSort = isSorted
                ? sortDir === 'asc'
                  ? 'ascending'
                  : 'descending'
                : undefined;

              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={ariaSort}
                  className={cn(
                    'px-4 py-3 text-left text-xs font-semibold text-on-navy uppercase tracking-[0.06em] whitespace-nowrap',
                    col.headerClassName,
                  )}
                >
                  {isSortable ? (
                    <button
                      type="button"
                      onClick={() => onSortChange!(col.sortKey!)}
                      className={cn(
                        'inline-flex items-center gap-1 uppercase font-medium cursor-pointer',
                        'transition-colors duration-[var(--duration-fast)]',
                        'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] rounded',
                        isSorted ? 'text-on-navy' : 'text-navy-300 hover:text-on-navy',
                      )}
                    >
                      <span>{col.header}</span>
                      {isSorted ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-50 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>

        <tbody>
          {loading ? (
            Array.from({ length: skeletonRows }).map((_, rowIndex) => (
              <tr key={rowIndex} className="border-b border-divider last:border-0">
                {columns.map((col, colIndex) => (
                  <td key={col.key} className="px-4 py-3">
                    <Skeleton className={cn('h-3.5', getSkeletonWidth(colIndex))} />
                  </td>
                ))}
              </tr>
            ))
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="p-0">
                <EmptyState
                  title={emptyTitle}
                  description={emptyDescription}
                  action={emptyAction}
                  className="px-4 py-12"
                />
              </td>
            </tr>
          ) : (
            data.map((row) => (
              <tr
                key={getRowKey(row)}
                tabIndex={onRowClick ? 0 : undefined}
                className={cn(
                  'border-b border-divider last:border-0',
                  // Row hover — navy-100 tint
                  'transition-colors duration-[var(--duration-fast)] hover:bg-navy-100',
                  onRowClick &&
                    'cursor-pointer focus-visible:outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--accent)]',
                )}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={
                  onRowClick
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onRowClick(row);
                        }
                      }
                    : undefined
                }
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn('h-[72px] px-4 py-3 text-ink-body align-middle', col.className)}
                  >
                    {col.cell(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export { DataTable };
