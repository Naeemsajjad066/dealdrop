import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Skeleton } from './skeleton';
import { EmptyState } from './empty-state';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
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
  className?: string;
}

/** Varied skeleton widths by column index — mimics real content distribution */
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
  className,
}: DataTableProps<T>) {
  return (
    <div className={cn('w-full overflow-x-auto rounded-lg border border-border', className)}>
      <table className="w-full text-sm border-collapse">
        <thead className="sticky top-0 bg-surface-subtle z-10">
          <tr className="border-b border-border">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cn(
                  'px-4 py-3 text-left text-xs font-medium text-text-muted uppercase tracking-normal whitespace-nowrap',
                  col.headerClassName,
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: skeletonRows }).map((_, rowIndex) => (
              <tr key={rowIndex} className="border-b border-border last:border-0">
                {columns.map((col, colIndex) => (
                  <td key={col.key} className="px-4 py-3">
                    <Skeleton className={cn('h-3.5', getSkeletonWidth(colIndex))} />
                  </td>
                ))}
              </tr>
            ))
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4">
                <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
              </td>
            </tr>
          ) : (
            data.map((row) => (
              <tr
                key={getRowKey(row)}
                className={cn(
                  'border-b border-border last:border-0',
                  'hover:bg-surface-subtle transition-colors',
                  onRowClick && 'cursor-pointer',
                )}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn('h-11 px-4 text-text align-middle', col.className)}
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
