/**
 * Customer deal detail page — /deals/:id
 *
 * design.md 10.3: two columns on desktop (7/5), single column on mobile.
 * Left:  large image, title, description.
 * Right: sticky panel — status badge, price block, countdown, stock bar,
 *        deal meta, reserve panel (placeholder, filled by M3).
 *
 * requirements.md 7.4:
 * - UUID validation before fetch → 404 view if invalid
 * - 404 from API → not-found view
 * - Scheduled at zero → "Starting..." and poll every 2 s
 * - Sold out / ended → read-only treatment
 */
import { useParams, Link } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { DealHero } from '../components/customer/DealHero';
import { PriceBlock } from '../components/customer/PriceBlock';
import { DealMeta } from '../components/customer/DealMeta';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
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

export function DealDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const qc = useQueryClient();

  // Guard: invalid UUID → show not-found immediately without calling the API
  if (!isUuid(id)) {
    return <NotFoundView />;
  }

  return <DealDetailContent id={id} qc={qc} />;
}

// ─── Inner component (UUID is valid here) ─────────────────────────────────────

function DealDetailContent({ id, qc }: { id: string; qc: ReturnType<typeof useQueryClient> }) {
  const { data, isLoading, isError, error, refetch } = useLiveDeal(id);
  const deal = data?.deal;

  // When a scheduled deal's countdown hits zero, poll every 2 s until LIVE
  const goLiveCountdown = useCountdown(
    deal?.status === 'SCHEDULED' ? deal.goLiveAt ?? null : null,
  );

  const fastPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (goLiveCountdown.isDone && deal?.status === 'SCHEDULED') {
      fastPollRef.current = setInterval(() => {
        void qc.invalidateQueries({ queryKey: dealKeys.detail(id) });
      }, POLL_GO_LIVE_MS);
    } else {
      if (fastPollRef.current) {
        clearInterval(fastPollRef.current);
        fastPollRef.current = null;
      }
    }
    return () => {
      if (fastPollRef.current) clearInterval(fastPollRef.current);
    };
  }, [goLiveCountdown.isDone, deal?.status, id, qc]);

  if (isLoading) return <DealDetailSkeleton />;

  if (isError) {
    // 404 from API
    const status = (error as { status?: number })?.status;
    if (status === 404) return <NotFoundView />;
    return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  }

  if (!deal) return <NotFoundView />;

  const isLive = deal.status === 'LIVE';
  const isScheduled = deal.status === 'SCHEDULED';
  const isSoldOut = deal.status === 'SOLD_OUT';
  const isEnded = deal.status === 'ENDED';

  return (
    <div>
      {/* Breadcrumb */}
      <nav className="mb-4 text-sm text-text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-text transition-colors">Deals</Link>
        <span className="mx-2 text-text-subtle">/</span>
        <span className="text-text">{deal.title}</span>
      </nav>

      {/* Two-column layout: 7/5 on desktop, stacked on mobile */}
      <div className="flex flex-col lg:flex-row gap-8">

        {/* ── Left column ────────────────────────────────────────── */}
        <div className="flex-[7] min-w-0">
          <DealHero src={deal.imageUrl} alt={deal.title} />
          <h1 className="mt-5 text-[32px] leading-[38px] font-semibold text-text tracking-[-0.015em]">
            {deal.title}
          </h1>
          {deal.description && (
            <p className="mt-3 text-base text-text-muted leading-7 max-w-[68ch]">
              {deal.description}
            </p>
          )}
        </div>

        {/* ── Right column (sticky panel) ─────────────────────────── */}
        <div className="flex-[5] lg:sticky lg:top-20 self-start">
          <div className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-4">

            {/* Status badge */}
            <DealStatusBadge status={deal.status} />

            {/* Price block */}
            <PriceBlock
              dealPrice={deal.dealPrice}
              originalPrice={deal.originalPrice}
            />

            {/* Countdown */}
            {isLive && deal.endAt && (
              <div>
                <Countdown target={deal.endAt} size="title" doneLabel="Finalizing..." />
                <p className="text-xs text-text-subtle mt-1">until the deal ends</p>
              </div>
            )}

            {isScheduled && (
              <div>
                <Countdown
                  target={deal.goLiveAt}
                  size="title"
                  doneLabel="Starting..."
                />
                <p className="text-xs text-text-subtle mt-1">until it goes live</p>
              </div>
            )}

            {/* Stock bar — live only */}
            {isLive && (
              <StockBar
                available={deal.availableStock}
                initial={deal.initialStock}
              />
            )}

            {/* Sold out / ended banners */}
            {isSoldOut && (
              <p className="text-sm font-medium text-danger">
                This deal is sold out.
              </p>
            )}
            {isEnded && (
              <p className="text-sm text-text-muted">
                This deal has ended.
              </p>
            )}

            {/* Deal meta */}
            <DealMeta deal={deal} />

            {/* Reserve panel — M3 will replace this placeholder */}
            <div id="reserve-panel-placeholder" />

            {/* Disabled state banners (not live / sold out / ended)
                per requirements.md 7.4: explanatory banner instead of bare disabled button */}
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

// ─── Loading skeleton ─────────────────────────────────────────────────────────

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

// ─── Not found view ───────────────────────────────────────────────────────────

function NotFoundView() {
  return (
    <div className="py-16 flex flex-col items-start gap-3">
      <p className="text-xs font-medium text-text-muted uppercase tracking-wide">404</p>
      <h1 className="text-2xl font-semibold text-text">Deal not found</h1>
      <p className="text-sm text-text-muted">
        This deal doesn't exist or the link is incorrect.
      </p>
      <Link to="/" className={buttonVariants({ variant: 'secondary' })}>
        Back to deals
      </Link>
    </div>
  );
}
