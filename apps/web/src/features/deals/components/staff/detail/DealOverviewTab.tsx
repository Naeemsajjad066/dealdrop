import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { DetailRow, SectionHeading } from '@/components/ui/detail-list';
import { ErrorState } from '@/components/ui/error-state';
import { ROUTES } from '@/constants/routes.constants';
import type { Reservation } from '@/features/reservations/api';
import { formatReservationDateTime } from '@/features/reservations/utils';
import { discountPercent, formatMoney } from '@/lib/money';
import type { Deal } from '../../../api';
import { DealHero } from '../../customer/DealHero';
import { DealRecentReservationsList } from './DealRecentReservationsList';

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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 flex flex-col gap-4 h-full">
          <DealHero
            src={deal.imageUrl}
            alt={deal.title}
            className="rounded-[12px] border border-divider w-full aspect-[4/3] bg-well shrink-0"
            imgClassName="object-center"
          />

          <Card className="p-5 sm:p-6 flex-1 flex flex-col gap-3">
            <SectionHeading>Description</SectionHeading>
            <p className="text-sm leading-[1.6] text-ink-body whitespace-pre-line">
              {deal.description || 'No description provided.'}
            </p>
          </Card>
        </div>

        <Card className="lg:col-span-7 p-5 sm:p-6 flex flex-col">
          {/* Pricing */}
          <section>
            <SectionHeading>Pricing</SectionHeading>
            <dl>
              <div className="grid grid-cols-[auto_1fr] items-baseline gap-4 py-3">
                <dt className="text-sm font-normal text-ink-muted shrink-0">Deal price</dt>
                <dd className="flex items-baseline flex-wrap justify-end gap-2 tabular-nums">
                  <span className="text-[20px] font-bold text-text-strong leading-tight">
                    {formatMoney(deal.dealPrice)}
                  </span>
                  {hasDiscount && (
                    <span className="text-[13px] font-normal text-ink-muted line-through">
                      {formatMoney(deal.originalPrice)}
                    </span>
                  )}
                  {pct > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-[var(--radius-full)] bg-success-subtle text-success text-xs font-semibold leading-none">
                      -{pct}%
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {/* Stock and rules */}
          <section className="mt-7">
            <SectionHeading>Stock and rules</SectionHeading>
            <dl>
              <DetailRow label="Available stock" value={deal.availableStock.toLocaleString()} tabular />
              <DetailRow
                label="Total stock (incl. adjustments)"
                value={deal.initialStock.toLocaleString()}
                tabular
              />
              <DetailRow
                label="Per-customer limit"
                value={`${deal.perCustomerLimit} ${deal.perCustomerLimit === 1 ? 'unit' : 'units'}`}
                tabular
              />
              <DetailRow
                label="Hold duration"
                value={`${Math.round(deal.holdSeconds / 60)} min`}
                tabular
                last
              />
            </dl>
          </section>

          {/* Schedule */}
          <section className="mt-7">
            <SectionHeading>Schedule</SectionHeading>
            <dl>
              <DetailRow
                label="Go-live"
                value={deal.goLiveAt ? formatReservationDateTime(deal.goLiveAt) : 'Not scheduled'}
                tabular
              />
              <DetailRow
                label="Ends"
                value={deal.endAt ? formatReservationDateTime(deal.endAt) : 'Not scheduled'}
                tabular
                last
              />
            </dl>
          </section>

          {/* Ownership */}
          <section className="mt-7">
            <SectionHeading>Ownership</SectionHeading>
            <dl>
              <DetailRow
                label="Owner"
                value={deal.owner?.name ?? `${deal.ownerId.slice(0, 8)}…`}
              />
              <DetailRow
                label="Created"
                value={formatReservationDateTime(deal.createdAt)}
                tabular
                last
              />
            </dl>
          </section>
        </Card>
      </div>

      {isOwner && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-text-strong">Recent reservations</h2>
            {totalReservationsCount > 0 && (
              <Link
                to={`${ROUTES.STAFF_RESERVATIONS}?dealId=${deal.id}`}
                className="text-sm font-semibold text-link hover:underline focus-visible:underline focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] rounded-[var(--radius-sm)] underline-offset-2 inline-flex items-center gap-1.5"
              >
                View all {totalReservationsCount} reservations
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
