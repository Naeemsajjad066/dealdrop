import { Link } from 'react-router-dom';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import { Check, Copy, ExternalLink } from 'lucide-react';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { DetailRow, SectionHeading } from '@/components/ui/detail-list';
import { Skeleton } from '@/components/ui/skeleton';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { StatusTimeline, type TimelineEvent } from '@/components/domain/StatusTimeline';
import { formatMoney } from '@/lib/money';
import { useReservationHistory } from '../hooks';
import {
  canViewDeal,
  formatReservationDateTime,
  getReferenceCode,
} from '../utils';
import type { Reservation } from '../api';

interface ReservationDetailDialogProps {
  reservation: Reservation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReservationDetailDialog({
  reservation,
  open,
  onOpenChange,
}: ReservationDetailDialogProps) {
  const { copied, copy } = useCopyToClipboard(1500);

  const { data: historyData, isLoading: historyLoading } = useReservationHistory(
    open && reservation ? reservation.id : '',
  );

  if (!reservation) return null;

  const deal = reservation.deal;
  const total = reservation.unitPrice * reservation.quantity;
  const refCode = getReferenceCode(reservation.id);
  const dealAvailable = canViewDeal(deal);

  const events: TimelineEvent[] = (() => {
    if (historyData?.history && historyData.history.length > 0) {
      return historyData.history.map((h) => ({
        id: h.id,
        label: h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus,
        timestamp: h.createdAt,
        actor: h.actor?.name ?? 'System',
      }));
    }

    const fallback: TimelineEvent[] = [
      {
        id: `${reservation.id}-created`,
        label: 'Reserved',
        timestamp: reservation.createdAt,
        actor: 'You',
      },
    ];
    if (reservation.updatedAt !== reservation.createdAt) {
      fallback.push({
        id: `${reservation.id}-updated`,
        label: reservation.status,
        timestamp: reservation.updatedAt,
        actor: 'System',
      });
    }
    return fallback;
  })();

  function handleCopyId() {
    if (!reservation) return;
    void copy(reservation.id);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent scrollable>
        <DialogHeader>
          <div className="flex items-center gap-2">
            <ReservationStatusBadge status={reservation.status} />
            <span className="text-xs font-mono text-text-tertiary">#{refCode}</span>
          </div>
          <DialogTitle className="mt-1">
            {deal?.title ?? 'Reservation details'}
          </DialogTitle>
          <DialogDescription>
            Reservation summary and status timestamps.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          {/* Reference ID well */}
          <div className="rounded-[10px] border border-divider bg-well px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Reference ID
              </p>
              <p className="font-mono text-[13px] text-text-strong break-all mt-0.5">
                {reservation.id}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCopyId}
              className="shrink-0 gap-1.5 border-[var(--copy-btn-border)]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
              <span className="sr-only" aria-live="polite">
                {copied ? 'Reference ID copied to clipboard' : ''}
              </span>
            </Button>
          </div>

          {/* Pricing & quantity breakdown */}
          <section className="mt-7">
            <SectionHeading>Summary</SectionHeading>
            <dl className="tabular">
              <DetailRow
                label="Quantity"
                value={`${reservation.quantity} ${reservation.quantity === 1 ? 'unit' : 'units'}`}
                tabular
              />
              <DetailRow
                label="Unit price"
                value={formatMoney(reservation.unitPrice)}
                tabular
                last
              />
              <div className="grid grid-cols-[auto_1fr] items-baseline gap-4 border-t border-rule-strong pt-3.5 pb-1">
                <dt className="text-sm font-semibold text-text-strong">Total</dt>
                <dd className="text-lg font-bold text-text-strong text-right tabular-nums">
                  {formatMoney(total)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Timestamps */}
          <section className="mt-7">
            <SectionHeading>Timestamps</SectionHeading>
            <dl className="tabular">
              <DetailRow
                label="Reserved"
                value={formatReservationDateTime(reservation.createdAt)}
                tabular
              />
              <DetailRow
                label="Hold expires"
                value={formatReservationDateTime(reservation.expiresAt)}
                tabular
              />
              <DetailRow
                label="Last updated"
                value={formatReservationDateTime(reservation.updatedAt)}
                tabular
                last
              />
            </dl>
          </section>

          {/* History timeline */}
          <section className="mt-7">
            <SectionHeading className="mb-3">Activity</SectionHeading>
            {historyLoading ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-36" />
              </div>
            ) : (
              <StatusTimeline events={events} />
            )}
          </section>
        </DialogBody>

        <DialogFooter>
          {dealAvailable && (
            <Link
              to={`/deals/${deal!.id}`}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              onClick={() => onOpenChange(false)}
            >
              View deal
              <ExternalLink className="h-3.5 w-3.5 ml-1.5" aria-hidden="true" />
            </Link>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
