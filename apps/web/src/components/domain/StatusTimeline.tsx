import { cn } from '@/lib/cn';

export interface TimelineEvent {
  id: string;
  label: string;
  timestamp: string;
  actor?: string;
  note?: string;
}

interface StatusTimelineProps {
  events: TimelineEvent[];
  className?: string;
}

function StatusTimeline({ events, className }: StatusTimelineProps) {
  return (
    <ol className={cn('relative border-l border-divider ml-2', className)}>
      {events.map((event, i) => (
        <li key={event.id} className="mb-6 ml-4">
          <div
            className={cn(
              'absolute -left-1.5 mt-1.5 w-3 h-3 rounded-full border-2',
              i === events.length - 1
                ? 'border-[var(--section-heading)] bg-[var(--section-heading)]'
                : 'border-divider bg-surface',
            )}
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-[var(--dialog-title)] leading-none">{event.label}</p>
          <time
            className="text-xs text-ink-muted mt-0.5 block"
            dateTime={event.timestamp}
          >
            {new Date(event.timestamp).toLocaleString()}
            {event.actor && (
              <span className="ml-1 text-ink-muted opacity-70">by {event.actor}</span>
            )}
          </time>
          {event.note && (
            <p className="text-xs text-ink-muted mt-1">{event.note}</p>
          )}
        </li>
      ))}
    </ol>
  );
}

export { StatusTimeline };
