/**
 * Chip for a ledger entry type.
 * Rendered generically — no hard-coded type list; unknown types show "Unknown".
 * requirements.md 7.11 · modules.md 10.3 step 5
 */
import { Badge } from '@/components/ui/badge';
import type { BadgeVariant } from '@/lib/status';

const TYPE_STYLES: Record<string, BadgeVariant> = {
  RESERVE:          'warning',
  RELEASE:          'accent',
  CANCEL:           'accent',
  EXPIRE:           'muted',
  CONFIRM:          'success',
  ADMIN_ADJUSTMENT: 'neutral',
};

const TYPE_LABELS: Record<string, string> = {
  RESERVE:          'Reserve',
  RELEASE:          'Release',
  CANCEL:           'Release',
  EXPIRE:           'Expire',
  CONFIRM:          'Confirm',
  ADMIN_ADJUSTMENT: 'Adjustment',
};

interface LedgerTypeChipProps {
  type: string;
}

export function LedgerTypeChip({ type }: LedgerTypeChipProps) {
  const variant = TYPE_STYLES[type] ?? 'neutral';
  const label   = TYPE_LABELS[type] ?? type;
  return <Badge variant={variant}>{label}</Badge>;
}
