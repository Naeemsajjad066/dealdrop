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
        const label =
          step === 'LIVE' && current === 'SOLD_OUT'
            ? 'Live / Sold out'
            : DEAL_STATUS_LABELS[step];

        return (
          <div key={step} className="flex items-center">
            {/* 1px connector line */}
            {i > 0 && (
              <div
                className={cn('h-px w-8 mx-2', done ? 'bg-border-strong' : 'bg-border')}
                aria-hidden="true"
              />
            )}
            {/* Text step — no circles per design.md 8.10 */}
            <span
              className={cn(
                'text-sm whitespace-nowrap pb-0.5',
                active && 'font-semibold text-text border-b-2 border-ink',
                done && 'text-text-muted',
                !done && !active && 'text-text-subtle',
              )}
              aria-current={active ? 'step' : undefined}
            >
              {label}
            </span>
          </div>
        );
      })}
    </nav>
  );
}

export { LifecycleStepper };
