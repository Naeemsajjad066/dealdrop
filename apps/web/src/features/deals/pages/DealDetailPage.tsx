/**
 * Customer deal detail page — /deals/:id
 * design.md 10.3 · requirements.md 7.4
 */
import { useParams, Link } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DealHero } from '../components/customer/DealHero';
import { DealMeta } from '../components/customer/DealMeta';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { Money } from '@/components/domain/Money';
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

  // Fast-poll every 2 s once the go-live countdown hits zero (requirements.md 7.3 step 2)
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
    // 404, or the API rejecting the id param (VALIDATION_ERROR), both mean the link is bad.
    const apiError = error as ApiError | null;
    if (apiError?.status === 404 || apiError?.code === 'VALIDATION_ERROR') return <NotFoundView />;
    return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  }

  if (!deal) return <NotFoundView />;

  const isLive      = deal.status === 'LIVE';
  const isScheduled = deal.status === 'SCHEDULED';
  const isSoldOut   = deal.status === 'SOLD_OUT';
  const isEnded     = deal.status === 'ENDED';

  return (
    <div>
      <nav className="mb-4 text-sm text-text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-text transition-colors">Deals</Link>
        <span className="mx-2 text-text-subtle">/</span>
        <span className="text-text">{deal.title}</span>
      </nav>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Left column */}
        <div className="flex-[7] min-w-0">
          <DealHero src={deal.imageUrl} alt={deal.title} className="rounded-lg border border-border" />
          <h1 className="mt-5 text-[32px] leading-[38px] font-semibold text-text tracking-[-0.015em]">
            {deal.title}
          </h1>
          {deal.description && (
            <p className="mt-3 text-base text-text-muted leading-7 max-w-[68ch]">
              {deal.description}
            </p>
          )}
        </div>

        {/* Right sticky panel */}
        <div className="flex-[5] lg:sticky lg:top-20 self-start">
          <div className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-4">
            <DealStatusBadge status={deal.status} />

            <Money
              amount={deal.dealPrice}
              originalAmount={deal.originalPrice}
              size="detail"
            />

            {isLive && deal.endAt && (
              <div>
                <Countdown target={deal.endAt} size="title" doneLabel="Finalizing..." />
                <p className="text-xs text-text-subtle mt-1">until the deal ends</p>
              </div>
            )}

            {isScheduled && (
              <div>
                <Countdown target={deal.goLiveAt} size="title" doneLabel="Starting..." />
                <p className="text-xs text-text-subtle mt-1">until it goes live</p>
              </div>
            )}

            {isLive && (
              <StockBar available={deal.availableStock} initial={deal.initialStock} />
            )}

            {isSoldOut && (
              <p className="text-sm font-medium text-danger">This deal is sold out.</p>
            )}
            {isEnded && (
              <p className="text-sm text-text-muted">This deal has ended.</p>
            )}

            <DealMeta deal={deal} />

            {/* Reserve panel — live deals only; renders nothing when not LIVE */}
            <ReservePanel deal={deal} />

            {/* Explanatory banners for non-live states — never a bare disabled button */}
            {isScheduled && (
              <p className="text-xs text-text-muted border border-border rounded-md px-3 py-2 bg-surface-subtle">
                This deal hasn't started yet. Come back when the countdown ends.
              </p>
            )}
            {isSoldOut && (
              <p className="text-xs text-text-muted border border-border rounded-md px-3 py-2 bg-surface-subtle">
                All units are reserved. Cancellations may release stock.
              </p>
            )}
            {isEnded && (
              <p className="text-xs text-text-muted border border-border rounded-md px-3 py-2 bg-surface-subtle">
                This deal has ended and is no longer available.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Skeletons ────────────────────────────────────────────────────────────────

function DealDetailSkeleton() {
  return (
    <div className="flex flex-col lg:flex-row gap-8">
      <div className="flex-[7] flex flex-col gap-4">
        <Skeleton className="w-full aspect-[4/3] rounded-lg" />
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
      <div className="flex-[5]">
        <div className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-4">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-9 w-full mt-2" />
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
