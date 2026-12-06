/**
 * Ledger entries table.
 * Time · type chip · quantity · signed delta (colored) · reason · actor · reservation link.
 * Load-more via client-side slicing when cursor pagination is absent.
 * requirements.md 7.11 · modules.md 10.3 step 6
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { LedgerTypeChip } from './LedgerTypeChip';
import { cn } from '@/lib/cn';
import type { LedgerEntry } from '../api';

const PAGE = 25;

interface LedgerTableProps {
  entries: LedgerEntry[];
  loading?: boolean;
}

const COLUMNS: Column<LedgerEntry>[] = [
  {
    key: 'time',
    header: 'Time',
    cell: (e) => (
      <span className="text-xs text-text-muted tabular whitespace-nowrap">
        {new Date(e.createdAt).toLocaleString()}
      </span>
    ),
  },
  {
    key: 'type',
    header: 'Type',
    cell: (e) => <LedgerTypeChip type={e.type} />,
  },
  {
    key: 'quantity',
    header: 'Qty',
    cell: (e) => <span className="tabular text-sm">{e.quantity}</span>,
  },
  {
    key: 'delta',
    header: 'Delta',
    cell: (e) => (
      <span className={cn(
        'tabular text-sm font-medium',
        e.delta > 0  && 'text-success',
        e.delta < 0  && 'text-danger',
        e.delta === 0 && 'text-text-subtle',
      )}>
        {e.delta > 0 ? `+${e.delta}` : e.delta}
      </span>
    ),
  },
  {
    key: 'reason',
    header: 'Reason',
    cell: (e) => (
      <span className="text-sm text-text-muted max-w-[200px] truncate block" title={e.reason}>
        {e.reason}
      </span>
    ),
    className: 'max-w-[200px]',
  },
  {
    key: 'actor',
    header: 'Actor',
    cell: (e) => (
      <span className="text-sm text-text-muted">
        {e.actor?.name ?? 'System'}
      </span>
    ),
  },
  {
    key: 'reservation',
    header: 'Reservation',
    cell: (e) =>
      e.reservationId ? (
        <Link
          to={`/my-reservations`}
          className="font-mono text-xs text-accent hover:underline underline-offset-2"
          onClick={(ev) => ev.stopPropagation()}
        >
          {e.reservationId.slice(0, 8)}…
        </Link>
      ) : (
        <span className="text-text-subtle text-xs">—</span>
      ),
  },
];

export function LedgerTable({ entries, loading }: LedgerTableProps) {
  const [shown, setShown] = useState(PAGE);
  const visible = entries.slice(0, shown);
  const hasMore = shown < entries.length;

  return (
    <div className="flex flex-col gap-3">
      <DataTable
        columns={COLUMNS}
        data={visible}
        getRowKey={(e) => e.id}
        loading={loading}
        emptyTitle="No ledger entries yet."
        skeletonRows={6}
      />

      {hasMore && (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => setShown((n) => n + PAGE)}
        >
          Load more ({entries.length - shown} remaining)
        </Button>
      )}
    </div>
  );
}
