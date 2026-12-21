import { prisma } from '@dealdrop/db';
import { AppError, ErrorCodes, DealJobName } from '@dealdrop/shared';
import type { DealJobData } from '@dealdrop/shared';
import { canEditDeal, isValidStateTransition } from '../../policies/deal.policy.js';
import { getDealsQueue } from '../../lib/queue.js';
import { publishDealEvent } from '../../lib/sse-publish.js';
import type { CreateDealInput, UpdateDealInput, ScheduleDealInput, AdjustStockInput } from './deals.schemas.js';
import type { DealStatus } from '@prisma/client';

const dealSelect = {
  id: true,
  ownerId: true,
  title: true,
  description: true,
  imageUrl: true,
  originalPrice: true,
  dealPrice: true,
  initialStock: true,
  availableStock: true,
  perCustomerLimit: true,
  holdSeconds: true,
  goLiveAt: true,
  endAt: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  owner: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
};

/** Minimal select for status checks — avoids fetching full deal unnecessarily */
const dealStatusSelect = {
  id: true,
  status: true,
} as const;

export class DealsService {
  /**
   * List deals with optional filtering, search, sorting, pagination, counts,
   * and per-deal reservation stock breakdown.
   */
  async listDeals(options: {
    status?: DealStatus;
    q?: string;
    owner?: 'all' | 'mine';
    sortBy?: 'schedule' | 'price' | 'stock' | 'createdAt';
    sortDir?: 'asc' | 'desc';
    page?: number;
    limit?: number;
    userId?: string;
    isStaff?: boolean;
  } = {}) {
    const {
      status,
      q,
      owner = 'all',
      sortBy = 'createdAt',
      sortDir = 'desc',
      page,
      limit,
      userId,
      isStaff = false,
    } = options;

    const emptyCounts: Record<'all' | DealStatus, number> = {
      all: 0,
      DRAFT: 0,
      SCHEDULED: 0,
      LIVE: 0,
      SOLD_OUT: 0,
      ENDED: 0,
    };

    // Customers can never see DRAFT deals — block explicit ?status=DRAFT too
    if (!isStaff && status === 'DRAFT') {
      return {
        deals: [],
        pagination: { page: page ?? 1, limit: limit ?? 0, total: 0, totalPages: 1 },
        counts: emptyCounts,
      };
    }

    const baseWhere: Record<string, unknown> = {};
    if (!isStaff) {
      baseWhere.status = { not: 'DRAFT' };
    }
    if (owner === 'mine' && userId) {
      baseWhere.ownerId = userId;
    }
    if (q && q.trim()) {
      baseWhere.title = { contains: q.trim(), mode: 'insensitive' };
    }

    const groupedCounts = await prisma.deal.groupBy({
      by: ['status'],
      where: baseWhere,
      _count: { _all: true },
    });

    const counts = { ...emptyCounts };
    for (const row of groupedCounts) {
      counts[row.status] = row._count._all;
      counts.all += row._count._all;
    }

    const where: Record<string, unknown> = status
      ? { ...baseWhere, status }
      : baseWhere;

    const orderBy =
      sortBy === 'price'
        ? [{ dealPrice: sortDir }, { createdAt: 'desc' as const }]
        : sortBy === 'stock'
          ? [{ availableStock: sortDir }, { createdAt: 'desc' as const }]
          : sortBy === 'schedule'
            ? [{ goLiveAt: sortDir }, { createdAt: 'desc' as const }]
            : [{ createdAt: sortDir }];

    const isPaginated = page !== undefined || limit !== undefined;
    const effectiveLimit = isPaginated ? (limit ?? 20) : undefined;
    const effectivePage = isPaginated ? (page ?? 1) : 1;
    const skip = isPaginated && effectiveLimit ? (effectivePage - 1) * effectiveLimit : undefined;

    const rows = await prisma.deal.findMany({
      where,
      select: dealSelect,
      orderBy,
      ...(skip !== undefined ? { skip } : {}),
      ...(effectiveLimit !== undefined ? { take: effectiveLimit } : {}),
    });

    const dealIds = rows.map((d) => d.id);
    const stockStats = new Map<string, { confirmedUnits: number; heldUnits: number }>();

    if (dealIds.length > 0) {
      const agg = await prisma.reservation.groupBy({
        by: ['dealId', 'status'],
        where: {
          dealId: { in: dealIds },
          status: { in: ['CONFIRMED', 'HELD', 'PAYMENT_PENDING'] },
        },
        _sum: { quantity: true },
      });

      for (const entry of agg) {
        const current = stockStats.get(entry.dealId) ?? { confirmedUnits: 0, heldUnits: 0 };
        const qty = entry._sum.quantity ?? 0;
        if (entry.status === 'CONFIRMED') {
          current.confirmedUnits += qty;
        } else {
          current.heldUnits += qty;
        }
        stockStats.set(entry.dealId, current);
      }
    }

    const deals = rows.map((d) => {
      const stats = stockStats.get(d.id) ?? { confirmedUnits: 0, heldUnits: 0 };
      return {
        ...d,
        confirmedUnits: stats.confirmedUnits,
        heldUnits: stats.heldUnits,
      };
    });

    const total = status ? counts[status] : counts.all;
    const totalPages = effectiveLimit ? Math.max(1, Math.ceil(total / effectiveLimit)) : 1;

    return {
      deals,
      pagination: {
        page: effectivePage,
        limit: effectiveLimit ?? total,
        total,
        totalPages,
      },
      counts,
    };
  }

  /**
   * Get a single deal by ID.
   * Attaches server-calculated reservation metrics when requested by ADMIN
   * or the owning DEAL_MANAGER.
   */
  async getDealById(
    id: string,
    viewer?: { userId: string; userRole: string },
  ) {
    const deal = await prisma.deal.findUnique({
      where: { id },
      select: dealSelect,
    });

    if (!deal) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
    }

    const canViewMetrics =
      viewer &&
      (viewer.userRole === 'ADMIN' ||
        (viewer.userRole === 'DEAL_MANAGER' && deal.ownerId === viewer.userId));

    // Always compute net admin adjustments — needed by customer StockBar to show
    // correct "X of Y left" denominator when admin has added units after creation.
    const adjustmentsAgg = await prisma.stockLedger.aggregate({
      where: { dealId: id, type: 'ADMIN_ADJUSTMENT' },
      _sum: { delta: true },
    });
    const netAdjustments = adjustmentsAgg._sum.delta ?? 0;

    if (!canViewMetrics) {
      return { ...deal, netAdjustments };
    }

    const reservations = await prisma.reservation.findMany({
      where: { dealId: id },
      select: {
        status: true,
        quantity: true,
        unitPrice: true,
      },
    });

    let unitsSold = 0;
    let heldUnits = 0;
    let confirmedValue = 0;
    const outcomes = {
      confirmed: 0,
      held: 0,
      processing: 0,
      cancelled: 0,
      expired: 0,
      totalReservations: reservations.length,
    };

    for (const r of reservations) {
      switch (r.status) {
        case 'CONFIRMED':
          outcomes.confirmed += 1;
          unitsSold += r.quantity;
          confirmedValue += r.unitPrice * r.quantity;
          break;
        case 'HELD':
          outcomes.held += 1;
          heldUnits += r.quantity;
          break;
        case 'PAYMENT_PENDING':
          outcomes.processing += 1;
          heldUnits += r.quantity;
          break;
        case 'CANCELLED':
          outcomes.cancelled += 1;
          break;
        case 'EXPIRED':
          outcomes.expired += 1;
          break;
      }
    }

    return {
      ...deal,
      netAdjustments,
      metrics: {
        unitsSold,
        heldUnits,
        confirmedValue,
        outcomes,
      },
    };
  }

  /**
   * Create a new deal in DRAFT state
   */
  async createDeal(ownerId: string, data: CreateDealInput) {
    const deal = await prisma.deal.create({
      data: {
        ownerId,
        title: data.title,
        description: data.description,
        imageUrl: data.imageUrl,
        originalPrice: data.originalPrice,
        dealPrice: data.dealPrice,
        initialStock: data.initialStock,
        availableStock: data.initialStock, // Start with full stock
        perCustomerLimit: data.perCustomerLimit,
        holdSeconds: data.holdSeconds,
        status: 'DRAFT',
        // goLiveAt and endAt are null until the deal is scheduled
      },
      select: dealSelect,
    });

    return deal;
  }

  /**
   * Update a deal (only in DRAFT state)
   */
  async updateDeal(id: string, data: UpdateDealInput) {
    return await prisma.$transaction(async (tx) => {
      // Lock deal for update
      const deal = await tx.deal.findUnique({
        where: { id },
        select: { id: true, status: true, originalPrice: true, dealPrice: true },
      });

      if (!deal) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
      }

      // Check if editable
      if (!canEditDeal(deal.status)) {
        throw new AppError(
          ErrorCodes.INVALID_STATE,
          'Cannot edit deal after it has been scheduled',
          400
        );
      }

      // Validate price relationship if one is being updated
      const newOriginalPrice = data.originalPrice ?? deal.originalPrice;
      const newDealPrice = data.dealPrice ?? deal.dealPrice;
      
      if (newDealPrice >= newOriginalPrice) {
        throw new AppError(
          ErrorCodes.VALIDATION_ERROR,
          'Deal price must be less than original price',
          400
        );
      }

      // Update deal
      const updated = await tx.deal.update({
        where: { id },
        data,
        select: dealSelect,
      });

      return updated;
    });
  }

  /**
   * Schedule a deal (DRAFT -> SCHEDULED)
   * Sets goLiveAt and endAt, transitions to SCHEDULED state
   */
  async scheduleDeal(id: string, data: ScheduleDealInput) {
    const deal = await prisma.deal.findUnique({
      where: { id },
      select: dealStatusSelect,
    });

    if (!deal) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
    }

    if (!isValidStateTransition(deal.status, 'SCHEDULED')) {
      throw new AppError(
        ErrorCodes.INVALID_STATE,
        `Cannot schedule deal from ${deal.status} state`,
        400
      );
    }

    const goLiveAt = new Date(data.goLiveAt);
    const endAt = new Date(data.endAt);

    // Update deal with schedule and enqueue worker jobs atomically
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.deal.update({
        where: { id },
        data: {
          goLiveAt,
          endAt,
          status: 'SCHEDULED',
        },
        select: dealSelect,
      });

      // Enqueue worker jobs for state transitions
      const queue = getDealsQueue();
      const jobData: DealJobData = { dealId: id };

      // Schedule go-live job
      await queue.add(DealJobName.GO_LIVE, jobData, {
        jobId: `${DealJobName.GO_LIVE}.${id}`,
        delay: goLiveAt.getTime() - Date.now(),
        removeOnComplete: true,
        removeOnFail: false,
      });

      // Schedule end job
      await queue.add(DealJobName.END, jobData, {
        jobId: `${DealJobName.END}.${id}`,
        delay: endAt.getTime() - Date.now(),
        removeOnComplete: true,
        removeOnFail: false,
      });

      return updated;
    });
  }

  /**
   * Unschedule a deal (SCHEDULED -> DRAFT)
   * Removes schedule, back to draft state
   */
  async unscheduleDeal(id: string) {
    const deal = await prisma.deal.findUnique({
      where: { id },
      select: dealStatusSelect,
    });

    if (!deal) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
    }

    if (!isValidStateTransition(deal.status, 'DRAFT')) {
      throw new AppError(
        ErrorCodes.INVALID_STATE,
        `Cannot unschedule deal from ${deal.status} state`,
        400
      );
    }

    // Update deal and cancel worker jobs atomically
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.deal.update({
        where: { id },
        data: {
          status: 'DRAFT',
          goLiveAt: null,
          endAt: null,
        },
        select: dealSelect,
      });

      // Cancel scheduled worker jobs
      const queue = getDealsQueue();
      await queue.remove(`${DealJobName.GO_LIVE}.${id}`);
      await queue.remove(`${DealJobName.END}.${id}`);

      return updated;
    });
  }

  /**
   * End a deal manually (LIVE/SOLD_OUT -> ENDED)
   * Admin or owner can end early
   */
  async endDeal(id: string) {
    const deal = await prisma.deal.findUnique({
      where: { id },
      select: dealStatusSelect,
    });

    if (!deal) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
    }

    if (!isValidStateTransition(deal.status, 'ENDED')) {
      throw new AppError(
        ErrorCodes.INVALID_STATE,
        `Cannot end deal from ${deal.status} state`,
        400
      );
    }

    const updated = await prisma.deal.update({
      where: { id },
      data: { status: 'ENDED' },
      select: dealSelect,
    });

    void publishDealEvent(id, {
      type: 'deal.status_changed',
      dealId: id,
      data: { status: 'ENDED', previousStatus: deal.status },
    });

    return updated;
  }

  /**
   * Delete a deal (only in DRAFT state)
   */
  async deleteDeal(id: string) {
    const deal = await prisma.deal.findUnique({
      where: { id },
      select: dealStatusSelect,
    });

    if (!deal) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
    }

    if (deal.status !== 'DRAFT') {
      throw new AppError(
        ErrorCodes.INVALID_STATE,
        'Can only delete deals in DRAFT state',
        400
      );
    }

    await prisma.deal.delete({ where: { id } });
  }

  /**
   * Transition deal to LIVE (called by worker at goLiveAt time)
   * Does not throw — worker jobs must be resilient
   */
  async transitionToLive(dealId: string) {
    const deal = await prisma.deal.findUnique({
      where: { id: dealId },
      select: { id: true, status: true, availableStock: true },
    });

    if (!deal || !isValidStateTransition(deal.status, 'LIVE')) {
      return; // Already handled or invalid state, skip
    }

    await prisma.deal.update({
      where: { id: dealId },
      data: { status: 'LIVE' },
    });

    void publishDealEvent(dealId, {
      type: 'deal.go_live',
      dealId,
      data: { availableStock: deal.availableStock },
    });
    void publishDealEvent(dealId, {
      type: 'deal.status_changed',
      dealId,
      data: { status: 'LIVE', previousStatus: deal.status },
    });
  }

  /**
   * Transition deal to SOLD_OUT (called when stock reaches 0)
   * Does not throw — called inside reservation transactions
   */
  async transitionToSoldOut(dealId: string) {
    const deal = await prisma.deal.findUnique({
      where: { id: dealId },
      select: { id: true, status: true },
    });

    if (!deal || !isValidStateTransition(deal.status, 'SOLD_OUT')) {
      return; // Already SOLD_OUT or invalid, skip
    }

    await prisma.deal.update({
      where: { id: dealId },
      data: { status: 'SOLD_OUT' },
    });
  }

  /**
   * Calculate new status based on a stock change.
   * Used by adjustStock() and transitionBackToLiveIfNeeded().
   *
   * @param currentStatus - Deal status before the change
   * @param oldStock      - Available stock before the change
   * @param newStock      - Available stock after the change
   * @param endAt         - Deal end time
   */
  private calculateStatusAfterStockChange(
    currentStatus: DealStatus,
    oldStock: number,
    newStock: number,
    endAt: Date | null
  ): DealStatus | undefined {
    // Stock restored from 0 → LIVE (only if deal hasn't ended)
    if (oldStock === 0 && newStock > 0 && currentStatus === 'SOLD_OUT') {
      return endAt && endAt > new Date() ? 'LIVE' : undefined;
    }
    // Stock depleted to 0 → SOLD_OUT
    if (newStock === 0 && currentStatus === 'LIVE') {
      return 'SOLD_OUT';
    }
    return undefined;
  }

  /**
   * Transition deal back to LIVE when stock becomes available.
   * Called after a reservation is cancelled or expired (Module 4).
   * Pass oldStock = 0 because the deal is SOLD_OUT, meaning stock
   * was 0 before the units were returned.
   * Does not throw — safe to call inside reservation transactions.
   */
  async transitionBackToLiveIfNeeded(dealId: string) {
    const deal = await prisma.deal.findUnique({
      where: { id: dealId },
      select: { id: true, status: true, availableStock: true, endAt: true },
    });

    if (!deal) return;

    // oldStock is 0 by definition: deal is SOLD_OUT so stock was 0 before release
    const newStatus = this.calculateStatusAfterStockChange(
      deal.status,
      0,
      deal.availableStock,
      deal.endAt
    );

    if (newStatus) {
      await prisma.deal.update({
        where: { id: dealId },
        data: { status: newStatus },
      });

      void publishDealEvent(dealId, {
        type: 'deal.status_changed',
        dealId,
        data: { status: newStatus, previousStatus: deal.status },
      });
      void publishDealEvent(dealId, {
        type: 'deal.stock_updated',
        dealId,
        data: { availableStock: deal.availableStock, status: newStatus },
      });
    }
  }

  /**
   * Get stock ledger for a deal
   * Returns all ledger entries ordered by time
   */
  /**
   * Get stock ledger for a deal with server-calculated running stock
   * (`stockBefore` / `stockAfter`) across full chronological history,
   * stable ordering (`createdAt ASC, id ASC`), `reservationId`, and optional pagination.
   */
  async getLedger(dealId: string, options: { page?: number; limit?: number } = {}) {
    const deal = await prisma.deal.findUnique({
      where: { id: dealId },
      select: { id: true, title: true, initialStock: true },
    });

    if (!deal) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
    }

    const allEntries = await prisma.stockLedger.findMany({
      where: { dealId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        reservationId: true,
        type: true,
        quantity: true,
        delta: true,
        reason: true,
        createdAt: true,
        actor: { select: { id: true, name: true, email: true } },
        reservation: { select: { id: true, status: true } },
      },
    });

    let running = deal.initialStock;
    const withRunning = allEntries.map((entry) => {
      const stockBefore = running;
      const stockAfter = running + entry.delta;
      running = stockAfter;
      return {
        ...entry,
        stockBefore,
        stockAfter,
      };
    });

    const total = withRunning.length;
    const isPaginated = options.page !== undefined || options.limit !== undefined;
    const effectiveLimit = isPaginated ? (options.limit ?? 25) : total;
    const effectivePage = isPaginated ? (options.page ?? 1) : 1;

    const ledger = isPaginated
      ? withRunning.slice(
          (effectivePage - 1) * effectiveLimit,
          effectivePage * effectiveLimit,
        )
      : withRunning;

    const totalPages = isPaginated && effectiveLimit > 0
      ? Math.max(1, Math.ceil(total / effectiveLimit))
      : 1;

    return {
      ledger,
      dealTitle: deal.title,
      pagination: {
        page: effectivePage,
        limit: effectiveLimit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Reconciliation report for a deal.
   * Independently derives expected stock, held units, sold units, and adjustments
   * from stock_ledger and compares with stored deal.availableStock.
   */
  async getReconciliation(dealId: string) {
    const deal = await prisma.deal.findUnique({
      where: { id: dealId },
      select: {
        id: true,
        title: true,
        initialStock: true,
        availableStock: true,
        status: true,
      },
    });

    if (!deal) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
    }

    const ledgerTotals = await prisma.stockLedger.groupBy({
      by: ['type'],
      where: { dealId },
      _sum: { delta: true, quantity: true },
      _count: { id: true },
    });

    const totalDelta = ledgerTotals.reduce(
      (sum, entry) => sum + (entry._sum.delta ?? 0),
      0,
    );

    const qtyByType = new Map<string, number>();
    const deltaByType = new Map<string, number>();
    for (const entry of ledgerTotals) {
      qtyByType.set(entry.type, entry._sum.quantity ?? 0);
      deltaByType.set(entry.type, entry._sum.delta ?? 0);
    }

    const reservedQty = qtyByType.get('RESERVE') ?? 0;
    const confirmedQty = qtyByType.get('CONFIRM') ?? 0;
    const releasedQty = qtyByType.get('RELEASE') ?? 0;
    const expiredQty = qtyByType.get('EXPIRE') ?? 0;

    const heldFromLedger = Math.max(
      0,
      reservedQty - confirmedQty - releasedQty - expiredQty,
    );
    const soldFromLedger = confirmedQty;
    const adjustmentsNet = deltaByType.get('ADMIN_ADJUSTMENT') ?? 0;

    const expectedStock = deal.initialStock + totalDelta;
    const balanced = expectedStock === deal.availableStock;

    return {
      dealId,
      title: deal.title,
      status: deal.status,
      initialStock: deal.initialStock,
      availableStock: deal.availableStock,
      heldFromLedger,
      soldFromLedger,
      adjustmentsNet,
      totalDelta,
      expectedStock,
      balanced,
      breakdown: ledgerTotals.map((e) => ({
        type: e.type,
        count: e._count.id,
        totalDelta: e._sum.delta ?? 0,
      })),
    };
  }
  /**
   * GET /deals/:id/analytics — per-deal performance metrics.
   * Accessible by ADMIN or the owning DEAL_MANAGER.
   */
  async getAnalytics(dealId: string, from?: string, to?: string) {
    const deal = await prisma.deal.findUnique({
      where: { id: dealId },
      select: { id: true, title: true, goLiveAt: true, createdAt: true, initialStock: true },
    });

    if (!deal) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
    }

    // Date range — defaults: from = deal createdAt, to = now
    const fromDate = from ? new Date(from) : deal.createdAt;
    const toDate   = to   ? new Date(to)   : new Date();

    const whereReservation = {
      dealId,
      createdAt: { gte: fromDate, lte: toDate },
    };

    // Count reservations by status
    const [counts, payments] = await Promise.all([
      prisma.reservation.groupBy({
        by: ['status'],
        where: whereReservation,
        _count: { id: true },
        _sum:   { quantity: true, unitPrice: true },
      }),
      prisma.payment.findMany({
        where: {
          reservation: { dealId },
          createdAt: { gte: fromDate, lte: toDate },
        },
        select: { status: true },
      }),
    ]);

    const countByStatus = Object.fromEntries(
      counts.map((r) => [r.status, r._count.id])
    ) as Record<string, number>;

    const total       = counts.reduce((s, r) => s + r._count.id, 0);
    const confirmed   = countByStatus['CONFIRMED']       ?? 0;
    const cancelled   = countByStatus['CANCELLED']       ?? 0;
    const expired     = countByStatus['EXPIRED']         ?? 0;

    const conversionRate    = total > 0 ? confirmed / total : 0;
    const expiredHoldRate   = total > 0 ? expired   / total : 0;

    const paymentFailures = payments.filter(
      (p) => p.status === 'DECLINED' || p.status === 'INVALID_CARD'
    ).length;
    const paymentFailureRate = payments.length > 0 ? paymentFailures / payments.length : 0;

    // Revenue from confirmed reservations
    // groupBy _sum.unitPrice gives sum of per-unit prices, not line totals.
    // Query actual line totals (quantity × unitPrice) per reservation directly.
    const revenueRows = await prisma.reservation.findMany({
      where: {
        ...whereReservation,
        status: { in: ['HELD', 'PAYMENT_PENDING', 'CONFIRMED'] },
      },
      select: { status: true, quantity: true, unitPrice: true },
    });

    const revenueConfirmed = revenueRows
      .filter((r) => r.status === 'CONFIRMED')
      .reduce((s, r) => s + r.quantity * r.unitPrice, 0);

    const revenuePotential = revenueRows
      .reduce((s, r) => s + r.quantity * r.unitPrice, 0);

    // Average hold used (seconds between createdAt and updatedAt for CONFIRMED)
    const confirmedReservations = await prisma.reservation.findMany({
      where: { ...whereReservation, status: 'CONFIRMED' },
      select: { createdAt: true, updatedAt: true },
    });
    const avgHoldUsedSeconds = confirmedReservations.length > 0
      ? Math.round(
          confirmedReservations.reduce(
            (s, r) => s + (r.updatedAt.getTime() - r.createdAt.getTime()) / 1000, 0
          ) / confirmedReservations.length
        )
      : 0;

    // Time to sell out: seconds between goLiveAt and first ledger entry that brought stock to 0
    let timeToSellOutSeconds: number | null = null;
    if (deal.goLiveAt) {
      const soldOutEntry = await prisma.stockLedger.findFirst({
        where: { dealId, type: 'RESERVE' },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });
      // Check if the deal ever sold out by looking at SOLD_OUT transition
      const soldOutDeal = await prisma.deal.findFirst({
        where: { id: dealId },
        select: { status: true, availableStock: true },
      });
      if (soldOutEntry && soldOutDeal && soldOutDeal.availableStock === 0) {
        timeToSellOutSeconds = Math.round(
          (soldOutEntry.createdAt.getTime() - deal.goLiveAt.getTime()) / 1000
        );
      }
    }

    return {
      dealId,
      period: {
        from: fromDate.toISOString(),
        to:   toDate.toISOString(),
      },
      totalReservations:    total,
      confirmedReservations: confirmed,
      cancelledReservations: cancelled,
      expiredReservations:   expired,
      conversionRate:        parseFloat(conversionRate.toFixed(4)),
      expiredHoldRate:       parseFloat(expiredHoldRate.toFixed(4)),
      paymentFailureRate:    parseFloat(paymentFailureRate.toFixed(4)),
      timeToSellOutSeconds,
      averageHoldUsedSeconds: avgHoldUsedSeconds,
      waitlistConversions:   0, // populated once waitlist is built
      revenueConfirmed,
      revenuePotential,
    };
  }

  /**
   * Transition deal to ENDED (called by worker at endAt time)
   * Does not throw — worker jobs must be resilient
   */
  async transitionToEnded(dealId: string) {
    const deal = await prisma.deal.findUnique({
      where: { id: dealId },
      select: { id: true, status: true },
    });

    if (!deal || !isValidStateTransition(deal.status, 'ENDED')) {
      return; // Already ended or invalid, skip
    }

    await prisma.deal.update({
      where: { id: dealId },
      data: { status: 'ENDED' },
    });

    void publishDealEvent(dealId, {
      type: 'deal.status_changed',
      dealId,
      data: { status: 'ENDED', previousStatus: deal.status },
    });
  }

  /**
   * Admin stock adjustment (manual correction with audit trail)
   * Can be positive (add stock) or negative (remove stock)
   * Writes to stock ledger with ADMIN_ADJUSTMENT type
   */
  async adjustStock(dealId: string, adminId: string, data: AdjustStockInput) {
    const { delta, reason } = data;

    return await prisma.$transaction(async (tx) => {
      // Lock and get deal
      const deal = await tx.deal.findUnique({
        where: { id: dealId },
        select: { 
          id: true, 
          availableStock: true, 
          status: true,
          endAt: true,
          title: true,
        },
      });

      if (!deal) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
      }

      const newStock = deal.availableStock + delta;

      // Prevent negative stock
      if (newStock < 0) {
        throw new AppError(
          ErrorCodes.INSUFFICIENT_STOCK,
          `Cannot reduce stock by ${Math.abs(delta)}. Only ${deal.availableStock} available.`,
          400
        );
      }

      // Calculate if status should change based on stock change
      const newStatus = this.calculateStatusAfterStockChange(
        deal.status,
        deal.availableStock,
        newStock,
        deal.endAt
      );

      // Update stock and status in one query.
      // initialStock is intentionally NOT updated here — it records the stock at
      // deal creation and never changes. The ledger carries the full adjustment history.
      // The UI derives "total capacity" from initialStock + net adjustments from the ledger.
      const updated = await tx.deal.update({
        where: { id: dealId },
        data: {
          availableStock: newStock,
          ...(newStatus && { status: newStatus }),
        },
        select: dealSelect,
      });

      // Write ledger entry
      await tx.stockLedger.create({
        data: {
          dealId,
          actorId: adminId,
          type: 'ADMIN_ADJUSTMENT',
          quantity: Math.abs(delta),
          delta,
          reason,
        },
      });

      return updated;
    });
  }
}

export const dealsService = new DealsService();
