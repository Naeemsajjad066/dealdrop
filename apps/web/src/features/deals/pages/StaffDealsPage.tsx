/**
 * Staff: Deal List — /staff/deals
 * requirements.md 7.7 · modules.md 9.3 step 4
 *
 * Features: status tabs, title search, "My deals" toggle (default on for managers),
 * New deal button, full DataTable with actions menu.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, type FilterChip } from '@/components/ui/filter-chips';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { buttonVariants } from '@/components/ui/button';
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
    <div className="flex flex-col gap-5">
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
        <FilterChips
          chips={STATUS_TABS}
          value={tab}
          onChange={(v) => setTab(v as TabValue)}
        />

        <div className="flex items-center gap-3">
          {/* Search */}
          <Input
            type="search"
            placeholder="Search deals…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-48 h-8 text-xs"
          />

          {/* My deals toggle */}
          <label className="flex items-center gap-2 text-sm text-text-muted cursor-pointer select-none">
            <input
              type="checkbox"
              className="rounded border border-border accent-ink"
              checked={myDeals}
              onChange={(e) => setMyDeals(e.target.checked)}
            />
            My deals
          </label>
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
