import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/ui/error-state';
import { ROUTES } from '@/constants/routes.constants';
import type { Reservation } from '@/features/reservations/api';
import { formatReservationDateTime } from '@/features/reservations/utils';
import { cn } from '@/lib/cn';
import { discountPercent, formatMoney } from '@/lib/money';
import type { Deal } from '../../../api';
import { DealHero } from '../../customer/DealHero';
import { DealRecentReservationsList } from './DealRecentReservationsList';

function PropertyGroup({
  title,
  last = false,
  children,
}: {
  title: string;
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn(!last && 'pb-4 border-b border-border')}>
      <h3 className="text-xs font-medium uppercase tracking-wider text-text-subtle mb-2">
        {title}
      </h3>
      <div className="divide-y divide-border/60">{children}</div>
    </div>
  );
}

function PropertyRow({
  label,
  value,
  tabular = false,
}: {
  label: string;
  value: string;
  tabular?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <span className="text-[13px] text-text-muted shrink-0">{label}</span>
      <span className={cn('text-sm font-medium text-text text-right', tabular && 'tabular')}>
        {value}
      </span>
    </div>
  );
}

interface DealOverviewTabProps {
  deal: Deal;
  isOwner: boolean;
  reservations: Reservation[];
  resLoading: boolean;
  resError: boolean;
  resErr: unknown;
  onRetryRes: () => void;
  totalReservationsCount: number;
}

export function DealOverviewTab({
  deal,
  isOwner,
  reservations,
  resLoading,
  resError,
  resErr,
  onRetryRes,
  totalReservationsCount,
}: DealOverviewTabProps) {
  const hasDiscount = deal.originalPrice > deal.dealPrice;
  const pct = hasDiscount ? discountPercent(deal.originalPrice, deal.dealPrice) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 flex flex-col gap-4">
          <DealHero
            src={deal.imageUrl}
            alt={deal.title}
            className="rounded-xl border border-border w-full aspect-[4/3]"
            imgClassName="object-center"
          />

          <div className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-2">
            <h2 className="text-base font-semibold text-text">Description</h2>
            <p className="text-sm text-text-muted leading-relaxed whitespace-pre-line">
              {deal.description || 'No description provided.'}
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-border bg-surface p-5 flex flex-col gap-5">
          <PropertyGroup title="Pricing">
            <div className="flex items-baseline justify-between gap-4 py-2">
              <span className="text-[13px] text-text-muted">Deal price</span>
              <div className="flex items-baseline flex-wrap justify-end gap-2 tabular">
                <span className="text-xl font-semibold text-text">
                  {formatMoney(deal.dealPrice)}
                </span>
                {hasDiscount && (
                  <span className="text-xs text-text-subtle line-through">
                    {formatMoney(deal.originalPrice)}
                  </span>
                )}
                {pct > 0 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded bg-success-subtle text-success text-xs font-semibold">
                    -{pct}%
                  </span>
                )}
              </div>
            </div>
          </PropertyGroup>

          <PropertyGroup title="Stock and rules">
            <PropertyRow label="Available stock" value={deal.availableStock.toLocaleString()} tabular />
            <PropertyRow
              label="Total stock (incl. adjustments)"
              value={deal.initialStock.toLocaleString()}
              tabular
            />
            <PropertyRow
              label="Per-customer limit"
              value={`${deal.perCustomerLimit} ${deal.perCustomerLimit === 1 ? 'unit' : 'units'}`}
              tabular
            />
            <PropertyRow
              label="Hold duration"
              value={`${Math.round(deal.holdSeconds / 60)} min`}
              tabular
            />
          </PropertyGroup>

          <PropertyGroup title="Schedule">
            <PropertyRow
              label="Go-live"
              value={deal.goLiveAt ? formatReservationDateTime(deal.goLiveAt) : 'Not scheduled'}
              tabular
            />
            <PropertyRow
              label="Ends"
              value={deal.endAt ? formatReservationDateTime(deal.endAt) : 'Not scheduled'}
              tabular
            />
          </PropertyGroup>

          <PropertyGroup title="Ownership" last>
            <PropertyRow
              label="Owner"
              value={deal.owner?.name ?? `${deal.ownerId.slice(0, 8)}…`}
            />
            <PropertyRow
              label="Created"
              value={formatReservationDateTime(deal.createdAt)}
              tabular
            />
          </PropertyGroup>
        </div>
      </div>

      {isOwner && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-text">Recent reservations</h2>
            {totalReservationsCount > 0 && (
              <Link
                to={`${ROUTES.STAFF_RESERVATIONS}?dealId=${deal.id}`}
                className="text-xs font-medium text-accent hover:underline underline-offset-2 inline-flex items-center gap-1"
              >
                View all {totalReservationsCount} reservations
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
          </div>

          {resError ? (
            <ErrorState error={resErr} onRetry={onRetryRes} className="py-6" />
          ) : (
            <DealRecentReservationsList
              reservations={reservations.slice(0, 5)}
              loading={resLoading}
            />
          )}
        </section>
      )}
    </div>
  );
}
