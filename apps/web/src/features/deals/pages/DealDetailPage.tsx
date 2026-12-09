/**
 * Customer deal detail page — /deals/:id
 * design.md 10.3 · requirements.md 7.4
 */
import { useParams, Link } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatMoney, discountPercent } from '@/lib/money';
import { DEAL_STATUS_LABELS, type DealStatus } from '@/lib/status';
import { DealHero } from '../components/customer/DealHero';
import { DealMeta } from '../components/customer/DealMeta';
import { StockBar } from '@/components/domain/StockBar';
import { Countdown } from '@/components/domain/Countdown';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import { buttonVariants } from '@/components/ui/button';
import { useLiveDeal } from '../hooks';
import { dealKeys } from '../keys';
import { isUuid } from '@/lib/uuid';
import { POLL_GO_LIVE_MS } from '../constants';
import { useCountdown } from '@/hooks/useCountdown';
import { ReservePanel } from '@/features/reservations/components/ReservePanel';
import type { ApiError } from '@/api/http';

const STATUS_DOT_CLASS: Record<DealStatus, string> = {
  DRAFT: 'bg-text-subtle',
  SCHEDULED: 'bg-accent',
  LIVE: 'bg-success animate-pulse',
  SOLD_OUT: 'bg-danger',
  ENDED: 'bg-text-subtle',
};

export function DealDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  if (!isUuid(id)) return <NotFoundView />;
  return <DealDetailContent id={id} />;
}

// ─── Inner component ──────────────────────────────────────────────────────────

function DealDetailContent({ id }: { id: string }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useLiveDeal(id);
  const deal = data?.deal;

  const goLiveCountdown = useCountdown(
    deal?.status === 'SCHEDULED' ? (deal.goLiveAt ?? null) : null,
  );

  const fastPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (goLiveCountdown.isDone && deal?.status === 'SCHEDULED') {
      fastPollRef.current ??= setInterval(
        () => void qc.invalidateQueries({ queryKey: dealKeys.detail(id) }),
        POLL_GO_LIVE_MS,
      );
    } else {
      clearInterval(fastPollRef.current ?? undefined);
      fastPollRef.current = null;
    }
    return () => clearInterval(fastPollRef.current ?? undefined);
  }, [goLiveCountdown.isDone, deal?.status, id, qc]);

  if (isLoading) return <DealDetailSkeleton />;

  if (isError) {
    const apiError = error as ApiError | null;
    if (apiError?.status === 404 || apiError?.code === 'VALIDATION_ERROR') return <NotFoundView />;
    return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  }

  if (!deal) return <NotFoundView />;

  const isLive      = deal.status === 'LIVE';
  const isScheduled = deal.status === 'SCHEDULED';
  const isSoldOut   = deal.status === 'SOLD_OUT';
  const isEnded     = deal.status === 'ENDED';
  const isDimmed    = isSoldOut || isEnded;

  const hasDiscount = deal.originalPrice > deal.dealPrice;
  const pct = hasDiscount ? discountPercent(deal.originalPrice, deal.dealPrice) : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb */}
      <nav
        className="flex items-center gap-1.5 text-xs text-text-muted min-w-0"
        aria-label="Breadcrumb"
      >
        <Link to="/" className="hover:text-text transition-colors shrink-0">
          Deals
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-text-subtle shrink-0" aria-hidden="true" />
        <span className="text-text font-medium truncate">{deal.title}</span>
      </nav>

      {/* Main 2-column PDP layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">

        {/* ── Left column: sticky product image ──────────────────────── */}
        <div className="lg:col-span-6 lg:sticky lg:top-20">
          <DealHero
            src={deal.imageUrl}
            alt={deal.title}
            className="rounded-xl border border-border w-full aspect-[4/3]"
            imgClassName="object-center"
          />
        </div>

        {/* ── Right column: unified offer panel ──────────────────────── */}
        <div className="lg:col-span-6 flex flex-col">
          {/* Status + Title + Description */}
          <div className="flex flex-col items-start">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md',
                'bg-surface border border-border text-xs font-medium leading-none',
                isDimmed ? 'text-text-muted' : 'text-text',
              )}
            >
              <span
                className={cn('w-1.5 h-1.5 rounded-full shrink-0', STATUS_DOT_CLASS[deal.status])}
                aria-hidden="true"
              />
              {DEAL_STATUS_LABELS[deal.status]}
            </span>

            <h1 className="mt-3 text-2xl sm:text-[28px] leading-[1.2] font-semibold text-text tracking-[-0.02em]">
              {deal.title}
            </h1>

            {deal.description && (
              <p className="mt-2.5 text-sm text-text-muted leading-relaxed max-w-[60ch] whitespace-pre-line">
                {deal.description}
              </p>
            )}
          </div>

          {/* Pricing block */}
          <div className="mt-6 pt-5 border-t border-border flex items-baseline flex-wrap gap-x-3 gap-y-1.5 tabular">
            <span className="text-[30px] leading-none font-bold tracking-[-0.025em] text-text">
              {formatMoney(deal.dealPrice)}
            </span>

            {hasDiscount && (
              <span className="text-sm text-text-subtle line-through">
                {formatMoney(deal.originalPrice)}
              </span>
            )}

            {pct > 0 && (
              <span
                className={cn(
                  'inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold leading-none',
                  isDimmed
                    ? 'bg-surface-subtle text-text-muted'
                    : 'bg-success-subtle text-success',
                )}
              >
                {pct}% off
              </span>
            )}
          </div>

          {/* Live stock & countdown */}
          {isLive && (
            <div className="mt-5 flex flex-col gap-3">
              <StockBar
                available={deal.availableStock}
                initial={deal.initialStock}
                total={deal.initialStock + (deal.netAdjustments ?? 0)}
              />
              {deal.endAt && (
                <div className="flex items-center justify-between gap-2 text-xs text-text-muted pt-1">
                  <span>Ends in</span>
                  <Countdown target={deal.endAt} size="inline" doneLabel="Finalizing..." />
                </div>
              )}
            </div>
          )}

          {/* Scheduled countdown */}
          {isScheduled && deal.goLiveAt && (
            <div className="mt-5 rounded-lg bg-surface-subtle border border-border/80 px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-text-muted">Goes live in</span>
              <Countdown target={deal.goLiveAt} size="inline" doneLabel="Starting..." />
            </div>
          )}

          {/* Availability / Reserve Action */}
          <div className="mt-5">
            {isLive && (
              <div className="rounded-xl border border-border bg-surface p-5">
                <ReservePanel deal={deal} />
              </div>
            )}

            {isScheduled && (
              <div className="rounded-xl border border-border bg-surface px-4 py-3.5">
                <p className="text-sm font-medium text-text">Scheduled drop</p>
                <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                  Reservations open automatically when the countdown ends.
                </p>
              </div>
            )}

            {isSoldOut && (
              <div className="rounded-xl border border-danger/25 bg-danger-subtle/40 px-4 py-3.5">
                <p className="text-sm font-medium text-danger">All units claimed</p>
                <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                  If a customer cancels their hold, stock may become available again.
                </p>
              </div>
            )}

            {isEnded && (
              <div className="rounded-xl border border-border bg-surface-subtle/60 px-4 py-3.5">
                <p className="text-xs text-text-muted leading-relaxed">
                  This offer has closed and is no longer accepting reservations.
                </p>
              </div>
            )}
          </div>

          {/* Offer Details */}
          <div className="mt-6 pt-5 border-t border-border">
            <h2 className="text-xs font-medium uppercase tracking-wider text-text-subtle mb-2">
              Offer details
            </h2>
            <DealMeta deal={deal} />
          </div>
        </div>

      </div>
    </div>
  );
}

// ─── Skeletons ────────────────────────────────────────────────────────────────

function DealDetailSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-4 w-48" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-6">
          <Skeleton className="w-full aspect-[4/3] rounded-xl" />
        </div>
        <div className="lg:col-span-6 flex flex-col">
          <Skeleton className="h-6 w-20 rounded-md" />
          <Skeleton className="h-8 w-3/4 mt-3" />
          <Skeleton className="h-4 w-full mt-2.5" />
          <Skeleton className="h-4 w-2/3 mt-1.5" />

          <div className="mt-6 pt-5 border-t border-border flex items-baseline gap-3">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-6 w-16 rounded-md" />
          </div>

          <Skeleton className="h-14 w-full rounded-xl mt-5" />

          <div className="mt-6 pt-5 border-t border-border flex flex-col gap-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

function NotFoundView() {
  return (
    <div className="py-16 flex flex-col items-start gap-3">
      <p className="text-xs font-medium text-text-muted uppercase tracking-wide">404</p>
      <h1 className="text-2xl font-semibold text-text">Deal not found</h1>
      <p className="text-sm text-text-muted">This deal doesn't exist or the link is incorrect.</p>
      <Link to="/" className={buttonVariants({ variant: 'secondary' })}>Back to deals</Link>
    </div>
  );
}
