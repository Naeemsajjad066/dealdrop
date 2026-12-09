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
            aria-pressed={active}
            className={cn(
              'inline-flex items-center gap-1.5 h-8 px-3',
              'rounded-[var(--radius-md)] border text-sm font-medium',
              'transition-colors duration-[var(--duration-fast)] select-none cursor-pointer',
              'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
              active
                // Active — navy-700 fill, gypsum text, no border needed
                ? 'bg-navy-700 text-on-navy border-navy-700'
                // Idle — surface card with 1px border-input at 40% opacity
                : 'bg-surface text-ink-muted border-border-input/40 hover:bg-navy-100 hover:text-text-strong hover:border-navy-100',
            )}
          >
            {chip.label}
            {chip.count !== undefined && (
              <span
                className={cn(
                  'inline-flex items-center justify-center min-w-[18px] h-[18px] px-1',
                  'rounded-[var(--radius-full)] text-[11px] font-medium tabular',
                  active
                    // On navy fill: subtle pill with gypsum text
                    ? 'bg-on-navy/20 text-on-navy'
                    : 'bg-bg-sunken text-ink-muted',
                  chip.count === 0 && 'opacity-50',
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
