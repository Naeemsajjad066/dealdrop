import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/session.js';
import { checkOrigin } from '../../middleware/origin.js';
import { requireCustomer, requireReservationOwnership } from './reservations.policy.js';
import {
  createReservationSchema,
  getReservationSchema,
  cancelReservationSchema,
  listReservationsSchema,
} from './reservations.schemas.js';
import {
  createReservation,
  listReservations,
  getReservation,
  cancelReservation,
} from './reservations.controller.js';

// ─── Deals-nested routes ──────────────────────────────────────────────────────
// Mounted under /deals by app.ts, so paths here are relative to /deals

export const dealsReservationRouter = Router({ mergeParams: true });

// POST /deals/:dealId/reservations — customer reserves units
dealsReservationRouter.post(
  '/',
  requireAuth,
  checkOrigin,
  requireCustomer,
  validate(createReservationSchema),
  createReservation
);

// ─── Standalone reservation routes ───────────────────────────────────────────
// Mounted under /reservations by app.ts

export const reservationsRouter = Router();

// GET /reservations — list reservations (scoped by role)
reservationsRouter.get(
  '/',
  requireAuth,
  validate(listReservationsSchema),
  listReservations
);

// GET /reservations/:id — get single reservation
reservationsRouter.get(
  '/:id',
  requireAuth,
  validate(getReservationSchema),
  requireReservationOwnership(),
  getReservation
);

// POST /reservations/:id/cancel — cancel a HELD reservation
reservationsRouter.post(
  '/:id/cancel',
  requireAuth,
  checkOrigin,
  validate(cancelReservationSchema),
  requireReservationOwnership(),
  cancelReservation
);
