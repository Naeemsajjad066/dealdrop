/**
 * Customer deal detail page — /deals/:id
 */
import { ChevronRight } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { isApiError } from '@/api/http';
import { ResourceStateView } from '@/components/common/ResourceStateView';
import { Countdown } from '@/components/domain/Countdown';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { StockBar } from '@/components/domain/StockBar';
import { ErrorState } from '@/components/ui/error-state';
import { ROUTES } from '@/constants/routes.constants';
import { ReservePanel } from '@/features/reservations/components/ReservePanel';
import { cn } from '@/lib/cn';
import { discountPercent, formatMoney } from '@/lib/money';
import { DEAL_STATUS_LABELS, type DealStatus } from '@/lib/status';
import { isUuid } from '@/lib/uuid';
import { DealDetailSkeleton } from '../components/customer/DealDetailSkeleton';
import { DealHero } from '../components/customer/DealHero';
import { DealMeta } from '../components/customer/DealMeta';
import { useDealDetailLive } from '../hooks/useDealDetailLive';

const STATUS_DOT_CLASS: Record<DealStatus, string> = {
  DRAFT: 'bg-ink-muted opacity-50',
  SCHEDULED: 'bg-accent',
  LIVE: 'bg-success animate-pulse',
  SOLD_OUT: 'bg-danger',
  ENDED: 'bg-ink-muted opacity-50',
};

function DealNotFound() {
  return (
    <ResourceStateView
      code="404"
      title="Deal not found"
      description="This deal doesn't exist or the link is incorrect."
      actionLabel="Back to deals"
      actionTo={ROUTES.HOME}
    />
  );
}

export function DealDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  if (!isUuid(id)) return <DealNotFound />;
  return <DealDetailContent id={id} />;
}

function DealDetailContent({ id }: { id: string }) {
  const { deal, isLoading, isError, error, refetch } = useDealDetailLive(id);

  if (isLoading) return <DealDetailSkeleton />;

  if (isError) {
    if (isApiError(error) && (error.status === 404 || error.code === 'VALIDATION_ERROR')) {
      return <DealNotFound />;
    }
    return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  }

  if (!deal) return <DealNotFound />;

  const isLive = deal.status === 'LIVE';
  const isScheduled = deal.status === 'SCHEDULED';
  const isSoldOut = deal.status === 'SOLD_OUT';
  const isEnded = deal.status === 'ENDED';
  const isDimmed = isSoldOut || isEnded;

  const hasDiscount = deal.originalPrice > deal.dealPrice;
  const pct = hasDiscount ? discountPercent(deal.originalPrice, deal.dealPrice) : 0;

  return (
    <div className="flex flex-col gap-6">
      <nav
        className="flex items-center gap-1.5 text-[13px] text-ink-muted min-w-0"
        aria-label="Breadcrumb"
      >
        <Link
          to={ROUTES.HOME}
          className="text-ink-muted hover:text-text-strong hover:underline underline-offset-2 transition-colors duration-[var(--duration-fast)] shrink-0"
        >
          Deals
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-ink-muted/60 shrink-0" aria-hidden="true" />
        <span className="text-text-strong font-semibold truncate">{deal.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-6 lg:sticky lg:top-20">
          <DealHero
            src={deal.imageUrl}
            alt={deal.title}
            className="rounded-[var(--radius-lg)] border border-divider w-full aspect-[4/3]"
            imgClassName="object-center"
          />
        </div>

        <div className="lg:col-span-6 flex flex-col">
          <div className="flex flex-col items-start">
            <DealStatusBadge status={deal.status} />

            <h1 className="mt-3 text-2xl sm:text-[28px] leading-[1.2] font-semibold text-[var(--dialog-title)] tracking-[-0.02em]">
              {deal.title}
            </h1>

            {deal.description && (
              <p className="mt-2.5 text-sm text-ink-muted leading-relaxed max-w-[60ch] whitespace-pre-line">
                {deal.description}
              </p>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-divider flex items-baseline flex-wrap gap-x-3 gap-y-1.5 tabular">
            <span className="text-[30px] leading-none font-bold tracking-[-0.025em] text-navy-900">
              {formatMoney(deal.dealPrice)}
            </span>

            {hasDiscount && (
              <span className="text-sm text-ink-muted line-through">
                {formatMoney(deal.originalPrice)}
              </span>
            )}

            {pct > 0 && (
              <span
                className={cn(
                  'inline-flex items-center px-2.5 py-1 rounded-[var(--radius-md)] text-xs font-semibold leading-none',
                  isDimmed
                    ? 'bg-navy-100 text-ink-muted'
                    : 'bg-success-subtle text-success',
                )}
              >
                {pct}% off
              </span>
            )}
          </div>

          {isLive && (
            <div className="mt-5 flex flex-col gap-3">
              <StockBar
                available={deal.availableStock}
                initial={deal.initialStock}
                total={deal.initialStock + (deal.netAdjustments ?? 0)}
              />
              {deal.endAt && (
                <div className="flex items-center justify-between gap-2 text-xs text-ink-muted pt-1">
                  <span>Ends in</span>
                  <Countdown target={deal.endAt} size="inline" doneLabel="Finalizing..." />
                </div>
              )}
            </div>
          )}

          {isScheduled && deal.goLiveAt && (
            <div className="mt-5 rounded-[var(--radius-lg)] bg-navy-100 border border-divider px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-ink-muted">Goes live in</span>
              <Countdown target={deal.goLiveAt} size="inline" doneLabel="Starting..." />
            </div>
          )}

          <div className="mt-5">
            {isLive && (
              <div className="rounded-[var(--radius-lg)] border border-divider bg-surface p-5">
                <ReservePanel deal={deal} />
              </div>
            )}

            {isScheduled && (
              <div className="rounded-[var(--radius-lg)] border border-divider bg-surface px-4 py-3.5">
                <p className="text-sm font-medium text-text-strong">Scheduled drop</p>
                <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                  Reservations open automatically when the countdown ends.
                </p>
              </div>
            )}

            {isSoldOut && (
              <div className="rounded-[var(--radius-lg)] border border-danger/25 bg-danger-subtle px-4 py-3.5">
                <p className="text-sm font-medium text-danger">All units claimed</p>
                <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                  If a customer cancels their hold, stock may become available again.
                </p>
              </div>
            )}

            {isEnded && (
              <div className="rounded-[var(--radius-lg)] border border-divider bg-bg-sunken px-4 py-3.5">
                <p className="text-xs text-ink-muted leading-relaxed">
                  This offer has closed and is no longer accepting reservations.
                </p>
              </div>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-divider">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-ink-muted mb-2">
              Offer details
            </h2>
            <DealMeta deal={deal} />
          </div>
        </div>
      </div>
    </div>
  );
}
