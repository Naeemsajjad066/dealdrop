import { CalendarClock, Flame, PackageCheck, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface NoDealsCardProps {
  filter: string;
  onResetFilter?: () => void;
}

const EMPTY_COPY: Record<
  string,
  { title: string; description: string; icon: typeof Tag }
> = {
  all: {
    title: 'No deals right now',
    description: 'New limited-stock offers appear here as soon as they are scheduled.',
    icon: Tag,
  },
  LIVE: {
    title: 'No live deals right now',
    description: 'Check upcoming drops or browse all offers to see what is available.',
    icon: Flame,
  },
  SCHEDULED: {
    title: 'No upcoming deals scheduled',
    description: 'New drops are added regularly. Check back soon or browse all offers.',
    icon: CalendarClock,
  },
  SOLD_OUT: {
    title: 'No sold-out deals',
    description: 'None of the current offers are sold out at the moment.',
    icon: PackageCheck,
  },
  ENDED: {
    title: 'No ended deals',
    description: 'Closed offers will appear here once their deal window ends.',
    icon: Tag,
  },
};

export function NoDealsCard({ filter, onResetFilter }: NoDealsCardProps) {
  const config = EMPTY_COPY[filter] ?? EMPTY_COPY.all;
  const Icon = config.icon;
  const isFiltered = filter !== 'all';

  return (
    <div className="rounded-xl border border-border bg-surface px-6 py-12 sm:py-14 flex flex-col items-center text-center">
      <div
        className="w-11 h-11 rounded-lg bg-surface-subtle border border-border/80 flex items-center justify-center text-text-muted mb-4"
        aria-hidden="true"
      >
        <Icon className="h-5 w-5" />
      </div>

      <h2 className="text-base font-semibold text-text tracking-[-0.01em]">
        {config.title}
      </h2>
      <p className="mt-1.5 text-sm text-text-muted max-w-md leading-relaxed">
        {config.description}
      </p>

      {isFiltered && onResetFilter && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onResetFilter}
          className="mt-5"
        >
          View all deals
        </Button>
      )}
    </div>
  );
}
