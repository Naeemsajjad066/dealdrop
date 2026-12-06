/**
 * Expandable reservation status history.
 * Uses GET /reservations/:id/history when available; falls back to
 * created/updated times only (modules.md 7.3 step 9).
 * requirements.md 7.6
 */
import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { StatusTimeline, type TimelineEvent } from '@/components/domain/StatusTimeline';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useReservationHistory } from '../hooks';
import type { Reservation } from '../api';

interface ReservationHistoryProps {
  reservation: Reservation;
}

export function ReservationHistory({ reservation }: ReservationHistoryProps) {
  const [expanded, setExpanded] = useState(false);
  const { data, isLoading, isError } = useReservationHistory(reservation.id);

  // Build events — either from the history endpoint or the fallback two-event timeline
  const events: TimelineEvent[] = (() => {
    if (data?.history && data.history.length > 0) {
      return data.history.map((h) => ({
        id: h.id,
        label: h.fromStatus
          ? `${h.fromStatus} → ${h.toStatus}`
          : h.toStatus,
        timestamp: h.createdAt,
        actor: h.actor?.name ?? (h.actorId ? 'System' : 'System'),
      }));
    }

    // Fallback: show created and last-updated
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

  return (
    <div className="border-t border-border pt-3 mt-1">
      <Button
        variant="ghost"
        size="sm"
        className="h-7 px-0 text-xs text-text-muted hover:text-text gap-1"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" />
        )}
        {expanded ? 'Hide history' : 'Show history'}
      </Button>

      {expanded && (
        <div className="mt-3">
          {isLoading && (
            <div className="flex flex-col gap-2 ml-4">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          )}
          {isError && (
            <p className="text-xs text-text-muted ml-4">
              History unavailable.
            </p>
          )}
          {!isLoading && !isError && (
            <StatusTimeline events={events} />
          )}
        </div>
      )}
    </div>
  );
}
