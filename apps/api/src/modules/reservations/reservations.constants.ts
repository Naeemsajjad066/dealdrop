/**
 * Reservation module constants
 */

/**
 * Standard reservation projection with deal and user details
 * Use this for returning reservation data to clients
 */
export const reservationSelect = {
  id: true,
  dealId: true,
  userId: true,
  quantity: true,
  unitPrice: true,
  status: true,
  expiresAt: true,
  createdAt: true,
  updatedAt: true,
  deal: {
    select: {
      id: true,
      title: true,
      imageUrl: true,
      dealPrice: true,
      status: true,
    },
  },
  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} as const;
