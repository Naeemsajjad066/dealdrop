import { type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface KeyValueItem {
  label: string;
  value: ReactNode;
}

interface KeyValueListProps {
  items: KeyValueItem[];
  className?: string;
}

function KeyValueList({ items, className }: KeyValueListProps) {
  return (
    <dl className={cn('divide-y divide-divider', className)}>
      {items.map(({ label, value }) => (
        <div key={label} className="flex items-center justify-between py-2.5 gap-4">
          <dt className="text-sm text-ink-muted shrink-0">{label}</dt>
          <dd className="text-sm text-navy-900 font-medium text-right">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export { KeyValueList, type KeyValueItem };
