import type { FilterChip } from '@/components/ui/filter-chips';
import { ROLES } from '@/constants/app.constants';
import type { UserRole } from '@/lib/status';

export const USER_TABS: FilterChip[] = [
  { value: 'staff', label: 'Staff' },
  { value: 'customers', label: 'Customers' },
  { value: 'all', label: 'All' },
];

export const ROLE_OPTIONS: { value: UserRole; label: string; hint: string }[] = [
  {
    value: ROLES.DEAL_MANAGER,
    label: 'Manager',
    hint: 'Can create and manage their own deals and view reservations on them.',
  },
  {
    value: ROLES.ADMIN,
    label: 'Admin',
    hint: 'Full access to all deals, reservations, stock adjustments, and user accounts.',
  },
  {
    value: ROLES.CUSTOMER,
    label: 'Customer',
    hint: 'Standard customer access only; loses all staff console permissions.',
  },
];
