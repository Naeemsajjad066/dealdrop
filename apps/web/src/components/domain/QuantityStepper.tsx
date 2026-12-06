import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';

interface QuantityStepperProps {
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  className?: string;
}

function QuantityStepper({ value, min = 1, max, onChange, disabled, className }: QuantityStepperProps) {
  return (
    <div className={cn('inline-flex items-center gap-0 border border-border rounded-md', className)}>
      <Button
        variant="ghost"
        size="sm"
        className="rounded-r-none border-r border-border h-9 w-9 p-0"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        aria-label="Decrease quantity"
      >
        <Minus className="h-3.5 w-3.5" />
      </Button>
      <span
        className="tabular w-10 text-center text-sm font-medium text-text select-none"
        aria-live="polite"
        aria-atomic="true"
        aria-label={`Quantity: ${value}`}
      >
        {value}
      </span>
      <Button
        variant="ghost"
        size="sm"
        className="rounded-l-none border-l border-border h-9 w-9 p-0"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
      >
        <Plus className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

export { QuantityStepper };
