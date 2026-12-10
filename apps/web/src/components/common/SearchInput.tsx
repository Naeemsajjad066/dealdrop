import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/cn';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  placeholder?: string;
  ariaLabel?: string;
  clearAriaLabel?: string;
  className?: string;
  inputClassName?: string;
}

/**
 * Search input with leading magnifying glass icon and optional clear button.
 */
export function SearchInput({
  value,
  onChange,
  onClear,
  placeholder = 'Search…',
  ariaLabel = 'Search',
  clearAriaLabel = 'Clear search',
  className,
  inputClassName,
}: SearchInputProps) {
  function handleClear() {
    if (onClear) onClear();
    else onChange('');
  }

  return (
    <div className={cn('relative', className)}>
      <Search
        className="h-4 w-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      />
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={cn('pl-9 pr-8 h-9 bg-surface', inputClassName)}
      />
      {value && (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-[var(--radius-sm)] text-text-secondary hover:text-text-strong cursor-pointer transition-colors duration-[var(--duration-fast)]"
          aria-label={clearAriaLabel}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
