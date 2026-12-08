import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button, buttonVariants } from '@/components/ui/button';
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
  const [copied, setCopied] = useState(false);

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

  async function handleCopyId() {
    if (!reservation) return;
    try {
      await navigator.clipboard.writeText(reservation.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore if clipboard unavailable
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 pr-6">
            <ReservationStatusBadge status={reservation.status} />
            <span className="text-xs font-mono text-text-muted">#{refCode}</span>
          </div>
          <DialogTitle className="mt-1.5">
            {deal?.title ?? 'Reservation details'}
          </DialogTitle>
          <DialogDescription>
            Reservation summary and status timestamps.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {/* Reference ID */}
          <div className="rounded-lg border border-border bg-surface-subtle/60 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wide text-text-subtle">
                Reference ID
              </p>
              <p className="text-xs font-mono text-text truncate mt-0.5">
                {reservation.id}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleCopyId()}
              className="shrink-0 gap-1.5"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-success" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </Button>
          </div>

          {/* Pricing & quantity breakdown */}
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wider text-text-subtle mb-2">
              Summary
            </h3>
            <dl className="divide-y divide-border/70 border-y border-border/70 text-[13px] tabular">
              <div className="flex items-center justify-between py-2.5 gap-4">
                <dt className="text-text-muted">Quantity</dt>
                <dd className="font-medium text-text">
                  {reservation.quantity}{' '}
                  {reservation.quantity === 1 ? 'unit' : 'units'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-4">
                <dt className="text-text-muted">Unit price</dt>
                <dd className="font-medium text-text">
                  {formatMoney(reservation.unitPrice)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-4">
                <dt className="text-text font-medium">Total</dt>
                <dd className="font-semibold text-text">
                  {formatMoney(total)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Timestamps */}
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wider text-text-subtle mb-2">
              Timestamps
            </h3>
            <dl className="divide-y divide-border/70 border-y border-border/70 text-[13px] tabular">
              <div className="flex items-center justify-between py-2.5 gap-4">
                <dt className="text-text-muted">Reserved</dt>
                <dd className="text-text text-right">
                  {formatReservationDateTime(reservation.createdAt)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-4">
                <dt className="text-text-muted">Hold expires</dt>
                <dd className="text-text text-right">
                  {formatReservationDateTime(reservation.expiresAt)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-4">
                <dt className="text-text-muted">Last updated</dt>
                <dd className="text-text text-right">
                  {formatReservationDateTime(reservation.updatedAt)}
                </dd>
              </div>
            </dl>
          </div>

          {/* History timeline */}
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wider text-text-subtle mb-2.5">
              Activity
            </h3>
            {historyLoading ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-36" />
              </div>
            ) : (
              <StatusTimeline events={events} />
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          {dealAvailable && (
            <Link
              to={`/deals/${deal!.id}`}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              onClick={() => onOpenChange(false)}
            >
              View deal
              <ExternalLink className="h-3.5 w-3.5 ml-1.5" />
            </Link>
          )}
          <Button
            type="button"
            variant="secondary"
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
