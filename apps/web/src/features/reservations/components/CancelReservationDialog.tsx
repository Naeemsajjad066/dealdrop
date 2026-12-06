/**
 * Confirm dialog for cancelling a HELD reservation.
 * States the consequence clearly before the user confirms.
 * modules.md 7.3 step 8 · requirements.md 7.6
 */
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface CancelReservationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  loading?: boolean;
  quantity: number;
}

export function CancelReservationDialog({
  open,
  onOpenChange,
  onConfirm,
  loading,
  quantity,
}: CancelReservationDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Cancel this reservation?"
      description={
        <>
          This will release{' '}
          <strong>
            {quantity} {quantity === 1 ? 'unit' : 'units'}
          </strong>{' '}
          back to available stock. This cannot be undone.
        </>
      }
      confirmLabel="Cancel reservation"
      cancelLabel="Keep it"
      variant="danger"
      loading={loading}
      onConfirm={onConfirm}
    />
  );
}
