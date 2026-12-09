/**
 * Status labels, badge style keys, and the staff action availability matrix.
 */

import type { components } from '@/api/schema';

export type DealStatus = components['schemas']['Deal']['status'];
export type ReservationStatus = components['schemas']['Reservation']['status'];
export type UserRole = components['schemas']['User']['role'];

// ─── Deal status ──────────────────────────────────────────────────────────────

export const DEAL_STATUS_LABELS: Record<DealStatus, string> = {
  DRAFT: 'Draft',
  SCHEDULED: 'Scheduled',
  LIVE: 'Live',
  SOLD_OUT: 'Sold out',
  ENDED: 'Ended',
};

/** Tailwind semantic color key for each deal status. */
export type BadgeVariant = 'neutral' | 'accent' | 'success' | 'danger' | 'warning' | 'muted';

export const DEAL_STATUS_BADGE: Record<DealStatus, BadgeVariant> = {
  DRAFT:     'muted',    // neutral — unpublished, dashed border applied in DealStatusBadge
  SCHEDULED: 'neutral',  // navy — upcoming, not an urgency signal
  LIVE:      'success',  // green — active now
  SOLD_OUT:  'warning',  // amber — depleted, not an error
  ENDED:     'muted',    // neutral grey — closed, not red
};

// ─── Reservation status ───────────────────────────────────────────────────────

export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  HELD: 'Held',
  PAYMENT_PENDING: 'Processing',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

export const RESERVATION_STATUS_BADGE: Record<ReservationStatus, BadgeVariant> = {
  HELD: 'warning',
  PAYMENT_PENDING: 'accent',
  CONFIRMED: 'success',
  CANCELLED: 'neutral',
  EXPIRED: 'muted',
};

// ─── User role ─────────────────────────────────────────────────────────────────

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Admin',
  DEAL_MANAGER: 'Manager',
  CUSTOMER: 'Customer',
};

export const ROLE_BADGE: Record<UserRole, BadgeVariant> = {
  ADMIN: 'accent',
  DEAL_MANAGER: 'neutral',
  CUSTOMER: 'muted',
};

// ─── Staff action matrix ─────────────────────────────────────────────────────

export type DealAction =
  | 'edit'
  | 'schedule'
  | 'unschedule'
  | 'end'
  | 'delete'
  | 'adjustStock'
  | 'view'
  | 'viewLedger';

interface DealContext {
  status: DealStatus;
  ownerId: string;
}

interface UserContext {
  id: string;
  role: UserRole;
}

/**
 * Returns the set of actions available to `user` on `deal`.
 * This is the pure function that the action menu and button visibility derive from.
 *
 * Matrix (from frontend-requirements.md 7.9):
 *
 * | Status    | Owner manager          | Admin                        | Others    |
 * |-----------|------------------------|------------------------------|-----------|
 * | DRAFT     | Edit, Schedule, Delete | Edit, Schedule, Delete       | View only |
 * | SCHEDULED | Unschedule             | Unschedule                   | View only |
 * | LIVE      | End                    | End, Adjust stock            | View only |
 * | SOLD_OUT  | End                    | End, Adjust stock            | View only |
 * | ENDED     | —                      | —                            | View only |
 */
export function getDealActions(deal: DealContext, user: UserContext): Set<DealAction> {
  const actions = new Set<DealAction>(['view']);

  const isAdmin = user.role === 'ADMIN';
  const isOwnerManager = user.role === 'DEAL_MANAGER' && deal.ownerId === user.id;
  const canAct = isAdmin || isOwnerManager;

  // Ledger is available to admin and owner manager on any non-draft deal
  if (canAct && deal.status !== 'DRAFT') {
    actions.add('viewLedger');
  }

  switch (deal.status) {
    case 'DRAFT':
      if (canAct) {
        actions.add('edit');
        actions.add('schedule');
        actions.add('delete');
      }
      break;

    case 'SCHEDULED':
      if (canAct) {
        actions.add('unschedule');
      }
      break;

    case 'LIVE':
    case 'SOLD_OUT':
      if (canAct) {
        actions.add('end');
      }
      if (isAdmin) {
        actions.add('adjustStock');
      }
      break;

    case 'ENDED':
      // No mutating actions
      break;
  }

  return actions;
}

/** Lifecycle step order for the LifecycleStepper component. */
export const DEAL_LIFECYCLE_STEPS: DealStatus[] = [
  'DRAFT',
  'SCHEDULED',
  'LIVE',
  'ENDED',
];
