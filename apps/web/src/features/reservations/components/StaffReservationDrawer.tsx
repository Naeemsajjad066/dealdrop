/**
 * Read-only reservation details dialog/drawer for staff.
 * Shows full ID, customer, deal link, pricing at reservation time,
 * available timestamps, and status history.
 */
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
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { StatusTimeline, type TimelineEvent } from '@/components/domain/StatusTimeline';
import { formatMoney } from '@/lib/money';
import { useReservationHistory } from '../hooks';
import { formatReservationDateTime, getReferenceCode } from '../utils';
import type { Reservation } from '../api';

interface StaffReservationDrawerProps {
  reservation: Reservation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function StaffReservationDrawer({
  reservation,
  open,
  onOpenChange,
}: StaffReservationDrawerProps) {
  const [copied, setCopied] = useState(false);

  const { data: historyData, isLoading: historyLoading } = useReservationHistory(
    open && reservation ? reservation.id : '',
  );

  if (!reservation) return null;

  const refCode = getReferenceCode(reservation.id);
  const total = reservation.unitPrice * reservation.quantity;

  const events: TimelineEvent[] = (historyData?.history ?? []).map((h) => ({
    id: h.id,
    label: h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus,
    timestamp: h.createdAt,
    actor: h.actor?.name ?? 'System',
  }));

  async function handleCopyId() {
    if (!reservation) return;
    try {
      await navigator.clipboard.writeText(reservation.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API unavailable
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
            {reservation.deal?.title ?? 'Reservation details'}
          </DialogTitle>
          <DialogDescription>
            Read-only reservation record and status history.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {/* Full ID */}
          <div className="rounded-lg border border-border bg-surface-subtle/60 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wide text-text-subtle">
                Full Reservation ID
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

          {/* Customer & Deal */}
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wider text-text-subtle mb-2">
              Customer &amp; Deal
            </h3>
            <dl className="divide-y divide-border/70 border-y border-border/70 text-[13px]">
              <div className="flex items-center justify-between py-2.5 gap-4">
                <dt className="text-text-muted shrink-0">Customer</dt>
                <dd className="text-text font-medium text-right truncate">
                  {reservation.user?.name ?? '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-4">
                <dt className="text-text-muted shrink-0">Email</dt>
                <dd className="text-text text-right truncate">
                  {reservation.user?.email ?? '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-4">
                <dt className="text-text-muted shrink-0">Deal</dt>
                <dd className="text-right min-w-0">
                  <Link
                    to={`/staff/deals/${reservation.dealId}`}
                    onClick={() => onOpenChange(false)}
                    className="inline-flex items-center gap-1 font-medium text-accent hover:underline truncate max-w-[260px]"
                  >
                    <span className="truncate">
                      {reservation.deal?.title ?? reservation.dealId}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </Link>
                </dd>
              </div>
            </dl>
          </div>

          {/* Pricing at reservation time */}
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wider text-text-subtle mb-2">
              Pricing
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
                <dt className="text-text-muted">Unit price (at reservation)</dt>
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
                <dt className="text-text-muted">Created</dt>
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
              {reservation.activityAt && (
                <div className="flex items-center justify-between py-2.5 gap-4">
                  <dt className="text-text-muted">Status recorded</dt>
                  <dd className="text-text text-right">
                    {formatReservationDateTime(reservation.activityAt)}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Status history */}
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wider text-text-subtle mb-2.5">
              Status history
            </h3>
            {historyLoading ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-36" />
              </div>
            ) : events.length > 0 ? (
              <StatusTimeline events={events} />
            ) : (
              <p className="text-xs text-text-muted">
                No status transition events recorded.
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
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
