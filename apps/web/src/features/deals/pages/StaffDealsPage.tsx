/**
 * Staff: Deal List — /staff/deals
 * requirements.md 7.7 · modules.md 9.3 step 4
 *
 * Features: status tabs, title search, "My deals" toggle (default on for managers),
 * New deal button, full DataTable with actions menu.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, type FilterChip } from '@/components/ui/filter-chips';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/error-state';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { useDeals } from '../hooks';
import { StaffDealsTable } from '../components/staff/StaffDealsTable';
import { useSession } from '@/features/auth/session';
import type { DealStatus } from '@/lib/status';

type TabValue = 'all' | DealStatus;

const STATUS_TABS: FilterChip[] = [
  { value: 'all',       label: 'All' },
  { value: 'DRAFT',     label: 'Draft' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'LIVE',      label: 'Live' },
  { value: 'SOLD_OUT',  label: 'Sold out' },
  { value: 'ENDED',     label: 'Ended' },
];

export function StaffDealsPage() {
  const { user } = useSession();
  const isManager = user?.role === 'DEAL_MANAGER';

  const [tab,     setTab]     = useState<TabValue>('all');
  const [search,  setSearch]  = useState('');
  const [myDeals, setMyDeals] = useState(isManager); // default on for managers

  const { data, isLoading, isError, error, refetch } = useDeals(
    tab !== 'all' ? { status: tab } : {},
  );

  const deals = useMemo(() => {
    let list = data?.deals ?? [];

    if (myDeals && user) {
      list = list.filter((d) => d.ownerId === user.id);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((d) => d.title.toLowerCase().includes(q));
    }

    return list;
  }, [data?.deals, myDeals, search, user]);

  if (!user) return null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Deals"
        description="Create and manage deals through their lifecycle."
        action={
          <Link to="/staff/deals/new" className={buttonVariants({ variant: 'primary', size: 'md' })}>
            New deal
          </Link>
        }
      />

      {/* Filters row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Status tabs */}
        <FilterChips
          chips={STATUS_TABS}
          value={tab}
          onChange={(v) => setTab(v as TabValue)}
        />

        {/* Search + My deals toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Search — icon prefix, natural 36px height */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-subtle pointer-events-none" />
            <Input
              type="search"
              placeholder="Search deals"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-52 pl-8 text-sm"
            />
          </div>

          {/* My deals — toggle button, matches FilterChip style */}
          <button
            type="button"
            onClick={() => setMyDeals((v) => !v)}
            aria-pressed={myDeals}
            className={cn(
              'inline-flex items-center h-9 px-3 rounded-md text-sm font-medium border transition-colors select-none',
              'focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2',
              myDeals
                ? 'bg-ink text-ink-contrast border-ink'
                : 'bg-surface text-text-muted border-border hover:bg-surface-subtle hover:text-text hover:border-border-strong',
            )}
          >
            My deals
          </button>
        </div>
      </div>

      {/* Error */}
      {isError && (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-8" />
      )}

      {/* Table */}
      {!isError && (
        <StaffDealsTable deals={deals} user={user} loading={isLoading} />
      )}
    </div>
  );
}
