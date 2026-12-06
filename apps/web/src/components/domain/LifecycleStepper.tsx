import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { DEAL_LIFECYCLE_STEPS, DEAL_STATUS_LABELS, type DealStatus } from '@/lib/status';

interface LifecycleStepperProps {
  current: DealStatus;
  className?: string;
}

function LifecycleStepper({ current, className }: LifecycleStepperProps) {
  const steps = DEAL_LIFECYCLE_STEPS;
  const currentIdx = steps.indexOf(current === 'SOLD_OUT' ? 'LIVE' : current);

  return (
    <nav aria-label="Deal lifecycle" className={cn('flex items-center gap-0', className)}>
      {steps.map((step, i) => {
        const done = i < currentIdx;
        const active = i === currentIdx;
        const label = step === 'LIVE' && current === 'SOLD_OUT'
          ? 'Live / Sold out'
          : DEAL_STATUS_LABELS[step];

        return (
          <div key={step} className="flex items-center">
            {/* Connector */}
            {i > 0 && (
              <div
                className={cn('h-px w-8 mx-1', done || active ? 'bg-ink' : 'bg-border')}
                aria-hidden="true"
              />
            )}
            {/* Step */}
            <div className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  'w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-medium',
                  done && 'bg-ink border-ink text-ink-contrast',
                  active && 'bg-surface border-ink text-ink',
                  !done && !active && 'bg-surface border-border text-text-subtle',
                )}
                aria-current={active ? 'step' : undefined}
              >
                {done ? <Check className="w-3 h-3" /> : <span>{i + 1}</span>}
              </div>
              <span
                className={cn(
                  'text-xs whitespace-nowrap',
                  active ? 'text-text font-medium' : done ? 'text-text-muted' : 'text-text-subtle',
                )}
              >
                {label}
              </span>
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export { LifecycleStepper };
