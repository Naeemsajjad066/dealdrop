/**
 * Reconciliation summary card.
 * Shows four figures + balanced / unbalanced result.
 * Breakdown table is generated from the response — no hard-coded type names.
 * requirements.md 7.11 · modules.md 10.3 steps 4–5
 */
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';
import type { ReconciliationReport } from '../api';

interface ReconciliationCardProps {
  report?: ReconciliationReport;
  loading?: boolean;
}

export function ReconciliationCard({ report, loading }: ReconciliationCardProps) {
  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-4">
        <Skeleton className="h-5 w-40" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-6 w-32" />
      </div>
    );
  }

  if (!report) return null;

  const figures = [
    { label: 'Initial stock',   value: report.initialStock },
    { label: 'Net change',      value: report.totalDelta,   signed: true },
    { label: 'Expected',        value: report.expectedStock },
    { label: 'Current stock',   value: report.availableStock },
  ];

  return (
    <div className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-5">
      <h2 className="text-sm font-semibold text-text">Reconciliation</h2>

      {/* Four key figures */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {figures.map(({ label, value, signed }) => (
          <div key={label} className="flex flex-col gap-1 rounded-lg bg-surface-subtle p-3">
            <span className="text-xs text-text-muted">{label}</span>
            <span
              className={cn(
                'text-xl font-semibold tabular',
                signed && value > 0 && 'text-success',
                signed && value < 0 && 'text-danger',
                (!signed || value === 0) && 'text-text',
              )}
            >
              {signed && value > 0 ? `+${value}` : value}
            </span>
          </div>
        ))}
      </div>

      {/* Balanced indicator */}
      {report.balanced ? (
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-success" aria-hidden="true" />
          <span className="text-sm font-medium text-success">Balanced</span>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-danger" aria-hidden="true" />
          <span className="text-sm font-medium text-danger">
            Does not balance — difference of{' '}
            {report.availableStock - report.expectedStock}
          </span>
        </div>
      )}

      {/* Breakdown table — rendered generically */}
      {report.breakdown.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-subtle">
                <th className="px-4 py-2 text-left text-xs font-medium text-text-muted uppercase tracking-wide">Type</th>
                <th className="px-4 py-2 text-right text-xs font-medium text-text-muted uppercase tracking-wide">Count</th>
                <th className="px-4 py-2 text-right text-xs font-medium text-text-muted uppercase tracking-wide">Net delta</th>
              </tr>
            </thead>
            <tbody>
              {report.breakdown.map((row) => (
                <tr key={row.type} className="border-b border-border last:border-0">
                  <td className="px-4 py-2 text-text">{row.type}</td>
                  <td className="px-4 py-2 text-right tabular text-text-muted">{row.count}</td>
                  <td className={cn(
                    'px-4 py-2 text-right tabular font-medium',
                    row.totalDelta > 0 && 'text-success',
                    row.totalDelta < 0 && 'text-danger',
                    row.totalDelta === 0 && 'text-text-subtle',
                  )}>
                    {row.totalDelta > 0 ? `+${row.totalDelta}` : row.totalDelta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
