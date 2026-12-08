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
              'inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-sm font-medium border transition-colors select-none cursor-pointer',
              'focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2',
              active
                ? 'bg-ink text-ink-contrast border-ink'
                : 'bg-surface text-text-muted border-border hover:bg-surface-subtle hover:text-text hover:border-border-strong',
            )}
            aria-pressed={active}
          >
            {chip.label}
            {chip.count !== undefined && (
              <span
                className={cn(
                  'inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded text-[11px] font-medium tabular',
                  active
                    ? 'bg-white/20 text-ink-contrast'
                    : 'bg-surface-subtle text-text-subtle',
                )}
              >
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
