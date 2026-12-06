import { cn } from '@/lib/cn';

interface FilterChip {
  value: string;
  label: string;
  count?: number;
}

interface FilterChipsProps {
  chips: FilterChip[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

function FilterChips({ chips, value, onChange, className }: FilterChipsProps) {
  return (
    <div role="group" className={cn('flex flex-wrap gap-1.5', className)}>
      {chips.map((chip) => {
        const active = chip.value === value;
        return (
          <button
            key={chip.value}
            type="button"
            onClick={() => onChange(chip.value)}
            className={cn(
              'inline-flex items-center gap-1 rounded px-3 py-1 text-sm font-medium border transition-colors',
              'focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2',
              active
                ? 'bg-ink text-ink-contrast border-ink'
                : 'bg-surface text-text-muted border-border hover:bg-surface-subtle hover:text-text',
            )}
            aria-pressed={active}
          >
            {chip.label}
            {chip.count !== undefined && (
              <span className={cn('text-xs', active ? 'opacity-70' : 'text-text-subtle')}>
                {chip.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export { FilterChips, type FilterChip };
