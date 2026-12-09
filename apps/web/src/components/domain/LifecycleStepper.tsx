import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { DEAL_LIFECYCLE_STEPS, DEAL_STATUS_LABELS, type DealStatus } from '@/lib/status';

interface LifecycleStepperProps {
  current: DealStatus;
  timestamps?: Partial<Record<DealStatus, string | null | undefined>>;
  className?: string;
}

function formatStepTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(d);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
  return `${date}, ${time}`;
}

function LifecycleStepper({ current, timestamps, className }: LifecycleStepperProps) {
  const steps = DEAL_LIFECYCLE_STEPS;
  const currentIdx = steps.indexOf(current === 'SOLD_OUT' ? 'LIVE' : current);

  return (
    <nav aria-label="Deal lifecycle" className={cn('flex flex-wrap items-start gap-y-2', className)}>
      {steps.map((step, i) => {
        const done = i < currentIdx;
        const active = i === currentIdx;
        const isTerminal = current === 'ENDED';
        const label =
          step === 'LIVE' && current === 'SOLD_OUT'
            ? 'Live / Sold out'
            : DEAL_STATUS_LABELS[step];

        const rawTs =
          step === 'LIVE' && current === 'SOLD_OUT'
            ? (timestamps?.SOLD_OUT ?? timestamps?.LIVE)
            : timestamps?.[step];
        const tsText = rawTs ? formatStepTime(rawTs) : null;

        return (
          <div key={step} className="flex items-start">
            {/* Connector line */}
            {i > 0 && (
              <div
                className={cn(
                  'h-[2px] w-6 sm:w-10 mx-2 mt-2.5 shrink-0',
                  done || active ? 'bg-navy-700' : 'bg-divider',
                )}
                aria-hidden="true"
              />
            )}

            {/* Step dot + label + timestamp */}
            <div className="flex items-start gap-2">
              <span
                className={cn(
                  'w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0 mt-0.5',
                  (done || (active && isTerminal)) && 'bg-navy-700 text-on-navy',
                  active && !isTerminal && 'border-2 border-accent bg-surface',
                  !done && !active && 'border-2 border-divider bg-surface',
                )}
                aria-hidden="true"
              >
                {done || (active && isTerminal) ? (
                  <Check className="h-3 w-3" />
                ) : active ? (
                  <span className="w-2 h-2 rounded-full bg-accent" />
                ) : null}
              </span>

              <div className="flex flex-col">
                <span
                  className={cn(
                    'text-[13px] whitespace-nowrap leading-5',
                    active && 'font-semibold text-text-strong',
                    done && 'font-medium text-ink-body',
                    !done && !active && 'font-normal text-ink-muted',
                  )}
                  aria-current={active ? 'step' : undefined}
                >
                  {label}
                </span>
                {tsText && (
                  <span className="text-xs text-ink-muted tabular whitespace-nowrap leading-tight">
                    {tsText}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export { LifecycleStepper };
