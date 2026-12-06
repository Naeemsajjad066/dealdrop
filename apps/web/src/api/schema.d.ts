/**
 * Auto-generated from /openapi.json.
 * Run `npm run gen:api` to regenerate.
 *
 * This placeholder defines the minimum types needed to compile.
 * Replace it with the generated output once the backend is running.
 */

export interface paths {}
export interface components {
  schemas: {
    User: {
      id: string;
      email: string;
      name: string;
      role: 'ADMIN' | 'DEAL_MANAGER' | 'CUSTOMER';
      isActive: boolean;
      createdAt: string;
    };
    Deal: {
      id: string;
      ownerId: string;
      title: string;
      description: string;
      imageUrl: string;
      originalPrice: number;
      dealPrice: number;
      initialStock: number;
      availableStock: number;
      perCustomerLimit: number;
      holdSeconds: number;
      status: 'DRAFT' | 'SCHEDULED' | 'LIVE' | 'SOLD_OUT' | 'ENDED';
      goLiveAt: string | null;
      endAt: string | null;
      createdAt: string;
      updatedAt: string;
      owner?: components['schemas']['User'];
    };
    Reservation: {
      id: string;
      dealId: string;
      userId: string;
      quantity: number;
      unitPrice: number;
      status: 'HELD' | 'PAYMENT_PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';
      expiresAt: string;
      createdAt: string;
      updatedAt: string;
      deal?: components['schemas']['Deal'];
      user?: components['schemas']['User'];
    };
    LedgerEntry: {
      id: string;
      dealId: string;
      reservationId: string | null;
      actorId: string | null;
      type: 'RESERVE' | 'RELEASE' | 'EXPIRE' | 'CONFIRM' | 'ADMIN_ADJUSTMENT';
      quantity: number;
      delta: number;
      reason: string;
      createdAt: string;
      actor?: components['schemas']['User'] | null;
      reservation?: components['schemas']['Reservation'] | null;
    };
    ReconciliationReport: {
      initialStock: number;
      availableStock: number;
      totalDelta: number;
      expectedStock: number;
      balanced: boolean;
      breakdown: Array<{ type: string; count: number; totalDelta: number }>;
    };
    ApiError: {
      error: {
        code: string;
        message: string;
      };
    };
  };
}
