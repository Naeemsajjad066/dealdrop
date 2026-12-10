/**
 * Compact reconciliation summary card.
 * Displays Initial, Available, Held, Sold, an independent balance equation,
 * and a collapsible by-type summary.
 */
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';
import { LedgerTypeChip } from './LedgerTypeChip';
import type { ReconciliationReport } from '../api';

interface ReconciliationCardProps {
  report?: ReconciliationReport;
  loading?: boolean;
}

export function ReconciliationCard({ report, loading }: ReconciliationCardProps) {
  const [breakdownOpen, setBreakdownOpen] = useState(false);

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-surface p-4 flex flex-col gap-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-8 w-full rounded-md" />
      </div>
    );
  }

  if (!report) return null;

  const held = report.heldFromLedger ?? 0;
  const sold = report.soldFromLedger ?? 0;
  const adjustments = report.adjustmentsNet ?? 0;
  const diff = report.availableStock - report.expectedStock;

  const figures = [
    // When admin has added stock, initialStock reflects the full capacity.
    // Label it "Total capacity" so it's not confused with the original launch stock.
    { label: adjustments > 0 ? 'Initial Stock' : 'Initial stock', value: report.initialStock },
    { label: 'Available', value: report.availableStock },
    { label: 'Held (awaiting payment)', value: held },
    { label: 'Sold', value: sold },
  ];

  const capacityLabel = adjustments > 0 ? 'Total' : 'Initial';
  const equationText =
    adjustments !== 0
      ? `${capacityLabel} ${report.initialStock.toLocaleString()} ${adjustments > 0 ? `(incl. +${adjustments} adj)` : `− ${Math.abs(adjustments)} adj`} = Available ${report.availableStock.toLocaleString()} + Held ${held.toLocaleString()} + Sold ${sold.toLocaleString()}`
      : `${capacityLabel} ${report.initialStock.toLocaleString()} = Available ${report.availableStock.toLocaleString()} + Held ${held.toLocaleString()} + Sold ${sold.toLocaleString()}`;

  return (
    <div className="rounded-xl border border-border bg-surface p-4 flex flex-col gap-3">
      {/* Compact 4-figure summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {figures.map(({ label, value }) => (
          <div
            key={label}
            className="flex flex-col gap-0.5 rounded-lg bg-surface-subtle/70 border border-border/60 px-3.5 py-2.5"
          >
            <span className="text-xs text-text-muted truncate">{label}</span>
            <span className="text-lg font-semibold text-text tabular leading-tight">
              {value.toLocaleString()}
            </span>
          </div>
        ))}
      </div>

      {/* Independent balance check equation */}
      <div
        className={cn(
          'rounded-lg border px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs',
          report.balanced
            ? 'bg-success-subtle/60 border-success/25 text-success'
            : 'bg-danger-subtle/60 border-danger/25 text-danger',
        )}
      >
        <div className="flex items-center gap-2 font-medium">
          {report.balanced ? (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Balanced</span>
            </>
          ) : (
            <>
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Mismatch — difference of {diff > 0 ? `+${diff}` : diff} (expected{' '}
                {report.expectedStock.toLocaleString()}, stored{' '}
                {report.availableStock.toLocaleString()})
              </span>
            </>
          )}
        </div>

        <span className="font-mono text-text tabular">{equationText}</span>
      </div>

      {/* Collapsed by-type summary */}
      {report.breakdown.length > 0 && (
        <div className="border-t border-border/70 pt-2.5">
          <button
            type="button"
            onClick={() => setBreakdownOpen((v) => !v)}
            aria-expanded={breakdownOpen}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-text transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent rounded"
          >
            {breakdownOpen ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Summary by movement type ({report.breakdown.length})</span>
          </button>

          {breakdownOpen && (
            <div className="mt-2.5 overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-border bg-surface-subtle">
                    <th className="px-3.5 py-2 text-left text-xs font-medium text-text-muted uppercase tracking-wide">
                      Type
                    </th>
                    <th className="px-3.5 py-2 text-right text-xs font-medium text-text-muted uppercase tracking-wide">
                      Entries
                    </th>
                    <th className="px-3.5 py-2 text-right text-xs font-medium text-text-muted uppercase tracking-wide">
                      Change in available stock
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.breakdown.map((row) => (
                    <tr key={row.type} className="border-b border-border last:border-0">
                      <td className="px-3.5 py-2">
                        <LedgerTypeChip type={row.type} />
                      </td>
                      <td className="px-3.5 py-2 text-right tabular text-text-muted">
                        {row.count}
                      </td>
                      <td
                        className={cn(
                          'px-3.5 py-2 text-right tabular font-medium',
                          row.totalDelta > 0 && 'text-success',
                          row.totalDelta < 0 && 'text-danger',
                          row.totalDelta === 0 && 'text-text-subtle',
                        )}
                      >
                        {row.totalDelta > 0 ? `+${row.totalDelta}` : row.totalDelta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
