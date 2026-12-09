/**
 * Read-only reservation details dialog/drawer for staff.
 * Shows full ID, customer, deal link, pricing at reservation time,
 * available timestamps, and status history.
 */
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { StatusTimeline, type TimelineEvent } from '@/components/domain/StatusTimeline';
import { Button } from '@/components/ui/button';
import { DetailRow, SectionHeading } from '@/components/ui/detail-list';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';
import { formatMoney } from '@/lib/money';
import type { Reservation } from '../api';
import { useReservationHistory } from '../hooks';
import { formatReservationDateTime, getReferenceCode } from '../utils';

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
  const { copied, copy } = useCopyToClipboard(1500);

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
            {reservation.deal?.title ?? 'Reservation details'}
          </DialogTitle>
          <DialogDescription>
            Read-only reservation record and status history.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          {/* Full reservation ID well */}
          <div className="rounded-[10px] border border-divider bg-well px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Full Reservation ID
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
                {copied ? 'Reservation ID copied to clipboard' : ''}
              </span>
            </Button>
          </div>

          {/* Customer & Deal */}
          <section className="mt-7">
            <SectionHeading>Customer &amp; Deal</SectionHeading>
            <dl>
              <DetailRow
                label="Customer"
                value={<span className="block truncate">{reservation.user?.name ?? '—'}</span>}
              />
              <DetailRow
                label="Email"
                value={<span className="block truncate">{reservation.user?.email ?? '—'}</span>}
              />
              <DetailRow
                label="Deal"
                last
                value={
                  <Link
                    to={`/staff/deals/${reservation.dealId}`}
                    onClick={() => onOpenChange(false)}
                    className="inline-flex items-center justify-end gap-1.5 font-semibold text-link hover:underline focus-visible:underline focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] rounded-[var(--radius-sm)] max-w-full"
                  >
                    <span className="truncate">
                      {reservation.deal?.title ?? reservation.dealId}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                }
              />
            </dl>
          </section>

          {/* Pricing at reservation time */}
          <section className="mt-7">
            <SectionHeading>Pricing</SectionHeading>
            <dl className="tabular">
              <DetailRow
                label="Quantity"
                value={`${reservation.quantity} ${reservation.quantity === 1 ? 'unit' : 'units'}`}
                tabular
              />
              <DetailRow
                label="Unit price (at reservation)"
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
                label="Created"
                value={formatReservationDateTime(reservation.createdAt)}
                tabular
              />
              <DetailRow
                label="Hold expires"
                value={formatReservationDateTime(reservation.expiresAt)}
                tabular
                last={!reservation.activityAt}
              />
              {reservation.activityAt && (
                <DetailRow
                  label="Status recorded"
                  value={formatReservationDateTime(reservation.activityAt)}
                  tabular
                  last
                />
              )}
            </dl>
          </section>

          {/* Status history */}
          <section className="mt-7">
            <SectionHeading className="mb-3">Status history</SectionHeading>
            {historyLoading ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-4 w-36" />
              </div>
            ) : events.length > 0 ? (
              <StatusTimeline events={events} />
            ) : (
              <p className="text-xs text-ink-muted">
                No status transition events recorded.
              </p>
            )}
          </section>
        </DialogBody>

        <DialogFooter>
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
