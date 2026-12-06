import { FilterChips } from '@/components/ui/filter-chips';
import { DEAL_FILTER_CHIPS } from '../../constants';

interface DealFiltersProps {
  value: string;
  onChange: (value: string) => void;
}

export function DealFilters({ value, onChange }: DealFiltersProps) {
  return (
    <FilterChips
      chips={DEAL_FILTER_CHIPS}
      value={value}
      onChange={onChange}
      aria-label="Filter deals by status"
    />
  );
}
