/**
 * Test cards helper — collapsible block shown when VITE_SHOW_TEST_CARDS=true.
 * Each card has a "Use" button that fills the card input.
 * requirements.md 7.5 · modules.md 8.3 step 9
 */
import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatCardNumber } from '../cardFormat';

interface TestCard {
  number: string;
  label: string;
  outcome: string;
}

const TEST_CARDS: TestCard[] = [
  {
    number: '4242424242424242',
    label: '4242 4242 4242 4242',
    outcome: 'Payment confirmed',
  },
  {
    number: '4000000000000002',
    label: '4000 0000 0000 0002',
    outcome: 'Payment declined',
  },
  {
    number: '4000000000000119',
    label: '4000 0000 0000 0119',
    outcome: 'Payment processing (~30 s)',
  },
  {
    number: '1234567890123456',
    label: '1234 5678 9012 3456',
    outcome: 'Invalid card',
  },
];

interface TestCardsHelperProps {
  onUse: (formattedNumber: string) => void;
}

export function TestCardsHelper({ onUse }: TestCardsHelperProps) {
  const [open, setOpen] = useState(false);

  if (!import.meta.env.VITE_SHOW_TEST_CARDS) return null;

  return (
    <div className="rounded-md border border-dashed border-border-strong">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-text-muted hover:text-text transition-colors"
        aria-expanded={open}
      >
        <span>Test cards</span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" />
        )}
      </button>

      {open && (
        <div className="border-t border-border px-4 pb-3 pt-2 flex flex-col gap-2">
          {TEST_CARDS.map((card) => (
            <div key={card.number} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-mono text-text tabular">{card.label}</p>
                <p className="text-xs text-text-subtle">{card.outcome}</p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="shrink-0 h-7 px-2 text-xs"
                onClick={() => onUse(formatCardNumber(card.number))}
              >
                Use
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
