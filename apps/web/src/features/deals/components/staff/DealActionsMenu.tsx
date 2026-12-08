/**
 * Row / page actions menu for a deal.
 * Derives available actions from getDealActions(deal, user) — the M0 matrix.
 * modules.md 9.3 step 4 · requirements.md 7.9
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { getDealActions } from '@/lib/status';
import { useDeleteDealMutation, useUnscheduleDealMutation, useEndDealMutation } from '../../hooks';
import { ScheduleDialog } from './ScheduleDialog';
import { AdjustStockDialog } from './AdjustStockDialog';
import type { Deal } from '../../api';
import type { components } from '@/api/schema';

type User = components['schemas']['User'];

interface DealActionsMenuProps {
  deal: Deal;
  user: User;
  /** If true renders a compact icon-only trigger (table rows). Full-width button otherwise. */
  compact?: boolean;
  /** If true, hides the "View" option (use when already on detail page) */
  hideView?: boolean;
  onDeleted?: () => void;
}

export function DealActionsMenu({ deal, user, compact = true, hideView = false, onDeleted }: DealActionsMenuProps) {
  const navigate = useNavigate();
  const actions = getDealActions({ status: deal.status, ownerId: deal.ownerId }, { id: user.id, role: user.role });

  const [scheduleOpen,    setScheduleOpen]    = useState(false);
  const [adjustOpen,      setAdjustOpen]      = useState(false);
  const [endConfirmOpen,  setEndConfirmOpen]  = useState(false);
  const [delConfirmOpen,  setDelConfirmOpen]  = useState(false);

  const { mutate: unschedule, isPending: unscheduling } = useUnscheduleDealMutation(deal.id);
  const { mutate: endDeal,    isPending: ending }        = useEndDealMutation(deal.id);
  const { mutate: deleteDeal, isPending: deleting }      = useDeleteDealMutation({ onSuccess: onDeleted });

  if (actions.size <= 1) {
    // Only "view" — nothing interactive to show
    return null;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {compact ? (
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label="Deal actions">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          ) : (
            <Button variant="secondary" size="sm">
              Actions
            </Button>
          )}
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-44">
          {!hideView && (
            <DropdownMenuItem onClick={() => navigate(`/staff/deals/${deal.id}`)}>
              View
            </DropdownMenuItem>
          )}

          {actions.has('edit') && (
            <DropdownMenuItem onClick={() => navigate(`/staff/deals/${deal.id}/edit`)}>
              Edit
            </DropdownMenuItem>
          )}

          {actions.has('schedule') && (
            <DropdownMenuItem onClick={() => setScheduleOpen(true)}>
              Schedule
            </DropdownMenuItem>
          )}

          {actions.has('unschedule') && (
            <DropdownMenuItem onClick={() => unschedule()} disabled={unscheduling}>
              Unschedule
            </DropdownMenuItem>
          )}

          {actions.has('end') && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-warning focus:text-warning"
                onClick={() => setEndConfirmOpen(true)}
              >
                End deal
              </DropdownMenuItem>
            </>
          )}

          {actions.has('adjustStock') && (
            <DropdownMenuItem onClick={() => setAdjustOpen(true)}>
              Adjust stock
            </DropdownMenuItem>
          )}

          {actions.has('viewLedger') && (
            <DropdownMenuItem onClick={() => navigate(`/staff/deals/${deal.id}/ledger`)}>
              Ledger
            </DropdownMenuItem>
          )}

          {actions.has('delete') && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-danger focus:text-danger"
                onClick={() => setDelConfirmOpen(true)}
              >
                Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Schedule dialog */}
      <ScheduleDialog
        dealId={deal.id}
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
      />

      {/* Adjust stock dialog */}
      <AdjustStockDialog
        deal={deal}
        open={adjustOpen}
        onOpenChange={setAdjustOpen}
      />

      {/* End confirm */}
      <ConfirmDialog
        open={endConfirmOpen}
        onOpenChange={setEndConfirmOpen}
        title="End this deal?"
        description="The deal will move to Ended and all HELD reservations will be released."
        confirmLabel="End deal"
        variant="danger"
        loading={ending}
        onConfirm={() => { endDeal(undefined, { onSuccess: () => setEndConfirmOpen(false) }); }}
      />

      {/* Delete confirm */}
      <ConfirmDialog
        open={delConfirmOpen}
        onOpenChange={setDelConfirmOpen}
        title="Delete this deal?"
        description="This permanently removes the deal. It cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={() => { deleteDeal(deal.id, { onSuccess: () => setDelConfirmOpen(false) }); }}
      />
    </>
  );
}
