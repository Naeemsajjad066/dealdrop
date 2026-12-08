/**
 * Ledger entries table.
 * Columns: Time (oldest first), Type, Quantity, Available stock (before → after),
 * Effect, Reason, Actor, Reservation.
 */
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { LedgerTypeChip } from './LedgerTypeChip';
import { formatLedgerDateTime } from './RefreshControls';
import { cn } from '@/lib/cn';
import type { LedgerEntry, LedgerPagination } from '../api';

interface LedgerTableProps {
  entries: LedgerEntry[];
  loading?: boolean;
  pagination?: LedgerPagination;
  onPageChange?: (page: number) => void;
}

function getMovementEffect(entry: LedgerEntry): string {
  switch (entry.type) {
    case 'RESERVE':
      return 'Available → Held';
    case 'CONFIRM':
      return 'Held → Sold';
    case 'RELEASE':
    case 'EXPIRE':
      return 'Held → Available';
    case 'ADMIN_ADJUSTMENT':
      return entry.delta >= 0
        ? `Manual adjustment (+${entry.delta} to Available)`
        : `Manual adjustment (−${Math.abs(entry.delta)} from Available)`;
    default:
      return '—';
  }
}

function formatDeltaLabel(delta: number): string {
  if (delta === 0) return 'no change';
  if (delta > 0) return `+${delta}`;
  return `−${Math.abs(delta)}`;
}

const COLUMNS: Column<LedgerEntry>[] = [
  {
    key: 'time',
    header: 'Time (oldest first)',
    cell: (e) => (
      <span className="text-xs text-text-muted tabular whitespace-nowrap">
        {formatLedgerDateTime(e.createdAt)}
      </span>
    ),
  },
  {
    key: 'type',
    header: 'Type',
    cell: (e) => <LedgerTypeChip type={e.type} />,
    className: 'whitespace-nowrap',
  },
  {
    key: 'quantity',
    header: 'Quantity',
    headerClassName: 'text-right',
    className: 'text-right',
    cell: (e) => <span className="tabular text-sm">{e.quantity.toLocaleString()}</span>,
  },
  {
    key: 'stock',
    header: 'Available stock',
    cell: (e) => {
      const hasRunning =
        e.stockBefore !== undefined && e.stockAfter !== undefined;
      return (
        <div className="flex items-baseline gap-1.5 tabular whitespace-nowrap text-sm">
          {hasRunning ? (
            <>
              <span className="text-text-muted">{e.stockBefore}</span>
              <span className="text-text-subtle">→</span>
              <span className="font-semibold text-text">{e.stockAfter}</span>
            </>
          ) : null}
          <span
            className={cn(
              'text-xs font-medium',
              e.delta > 0 && 'text-success',
              e.delta < 0 && 'text-danger',
              e.delta === 0 && 'text-text-subtle',
            )}
          >
            ({formatDeltaLabel(e.delta)})
          </span>
        </div>
      );
    },
  },
  {
    key: 'effect',
    header: 'Effect',
    cell: (e) => (
      <span className="text-xs font-medium text-text whitespace-nowrap">
        {getMovementEffect(e)}
      </span>
    ),
  },
  {
    key: 'reason',
    header: 'Reason',
    cell: (e) => (
      <span className="text-xs text-text-muted max-w-[200px] truncate block" title={e.reason}>
        {e.reason}
      </span>
    ),
    className: 'max-w-[200px]',
  },
  {
    key: 'actor',
    header: 'Actor',
    cell: (e) => (
      <span className="text-xs text-text-muted whitespace-nowrap">
        {e.actor?.name ?? 'System'}
      </span>
    ),
  },
  {
    key: 'reservation',
    header: 'Reservation',
    cell: (e) => {
      const resId = e.reservationId ?? e.reservation?.id;
      if (!resId) {
        return <span className="text-text-subtle text-xs">—</span>;
      }
      const shortRef = resId.slice(0, 8).toUpperCase();
      return (
        <Link
          to={`/staff/reservations?q=${shortRef}&scope=all`}
          title={resId}
          className="font-mono text-xs text-accent hover:underline underline-offset-2 whitespace-nowrap"
          onClick={(ev) => ev.stopPropagation()}
        >
          #{shortRef}
        </Link>
      );
    },
  },
];

export function LedgerTable({
  entries,
  loading,
  pagination,
  onPageChange,
}: LedgerTableProps) {
  const total = pagination?.total ?? entries.length;
  const page = pagination?.page ?? 1;
  const limit = pagination?.limit ?? entries.length;
  const totalPages = pagination?.totalPages ?? 1;
  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(total, page * limit);

  return (
    <div className="flex flex-col gap-3">
      <DataTable
        columns={COLUMNS}
        data={entries}
        getRowKey={(e) => e.id}
        loading={loading}
        emptyTitle="No ledger entries yet."
        emptyDescription="Stock movements from reservations and adjustments will appear here."
        skeletonRows={6}
      />

      {!loading && total > 0 && pagination && onPageChange && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-xs text-text-muted tabular">
            Showing {startIdx}–{endIdx} of {total} entries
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
      )}
    </div>
  );
}
