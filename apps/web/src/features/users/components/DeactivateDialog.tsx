/**
 * Confirm dialog for deactivating or reactivating a user.
 * States the consequence (all sessions end immediately) before confirming.
 * modules.md 11.3 step 6 · requirements.md 7.12
 */
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface DeactivateDialogProps {
  open:         boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm:    () => void;
  loading?:     boolean;
  userName:     string;
  isActive:     boolean;
}

export function DeactivateDialog({
  open,
  onOpenChange,
  onConfirm,
  loading,
  userName,
  isActive,
}: DeactivateDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isActive ? 'Deactivate account?' : 'Reactivate account?'}
      description={
        isActive
          ? <>
              This will immediately end all active sessions for{' '}
              <strong>{userName}</strong>. They will be redirected to login on
              their next request.
            </>
          : <>
              This will restore access for <strong>{userName}</strong>. They
              will be able to log in again.
            </>
      }
      confirmLabel={isActive ? 'Deactivate' : 'Reactivate'}
      cancelLabel="Cancel"
      variant={isActive ? 'danger' : 'primary'}
      loading={loading}
      onConfirm={onConfirm}
    />
  );
}
