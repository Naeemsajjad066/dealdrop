import { Link } from 'react-router-dom';
import { CopyButton } from '@/components/common/CopyButton';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { Skeleton } from '@/components/ui/skeleton';
import { routeTo } from '@/constants/routes.constants';
import { formatMoney } from '@/lib/money';
import type { Reservation } from '../api';
import { getReferenceCode } from '../utils';
import { ReservationActivityCell } from './ReservationActivityCell';

export function StaffReservationMobileSkeleton() {
  return (
    <>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-lg border border-border bg-surface p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-4 w-16" />
          </div>
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </>
  );
}

export function StaffReservationMobileCard({
  reservation: r,
  onSelect,
}: {
  reservation: Reservation;
  onSelect: () => void;
}) {
  const code = getReferenceCode(r.id);

  return (
    <article
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className="rounded-lg border border-border bg-surface p-3.5 flex flex-col gap-2.5 cursor-pointer hover:border-border-strong focus-visible:outline-2 focus-visible:outline-accent transition-colors"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ReservationStatusBadge status={r.status} />
          <CopyButton value={code} stopPropagation ariaLabel={`Copy reference ${code}`} />
        </div>
        <span className="text-sm font-semibold text-text tabular">
          {formatMoney(r.unitPrice * r.quantity)}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-text truncate">{r.user?.name ?? '—'}</p>
          <p className="text-xs text-text-subtle truncate">{r.user?.email ?? ''}</p>
        </div>
        <span className="text-xs text-text-muted tabular shrink-0">Qty: {r.quantity}</span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70 text-xs">
        <Link
          to={routeTo.staffDealDetail(r.dealId)}
          onClick={(e) => e.stopPropagation()}
          className="font-semibold text-link hover:underline truncate max-w-[160px]"
        >
          {r.deal?.title ?? `${r.dealId.slice(0, 8)}…`}
        </Link>
        <ReservationActivityCell reservation={r} />
      </div>
    </article>
  );
}
