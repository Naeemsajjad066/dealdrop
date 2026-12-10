/**
 * Application route paths and route builder helpers.
 */
export const ROUTES = {
  // Public / auth
  LOGIN: '/login',
  REGISTER: '/register',
  FORBIDDEN: '/forbidden',

  // Customer
  HOME: '/',
  DEAL_DETAIL: '/deals/:id',
  CHECKOUT: '/checkout/:reservationId',
  MY_RESERVATIONS: '/my-reservations',

  // Staff
  STAFF_ROOT: '/staff',
  STAFF_DEALS: '/staff/deals',
  STAFF_DEAL_NEW: '/staff/deals/new',
  STAFF_DEAL_DETAIL: '/staff/deals/:id',
  STAFF_DEAL_EDIT: '/staff/deals/:id/edit',
  STAFF_DEAL_LEDGER: '/staff/deals/:id/ledger',
  STAFF_DEAL_ANALYTICS: '/staff/deals/:id/analytics',
  STAFF_RESERVATIONS: '/staff/reservations',
  STAFF_USERS: '/staff/users',

  // Dev
  DEV_KIT: '/_kit',
} as const;

export const routeTo = {
  dealDetail: (id: string) => `/deals/${id}`,
  checkout: (reservationId: string) => `/checkout/${reservationId}`,
  staffDealDetail: (id: string) => `/staff/deals/${id}`,
  staffDealEdit: (id: string) => `/staff/deals/${id}/edit`,
  staffDealLedger: (id: string) => `/staff/deals/${id}/ledger`,
  staffDealAnalytics: (id: string) => `/staff/deals/${id}/analytics`,
} as const;
