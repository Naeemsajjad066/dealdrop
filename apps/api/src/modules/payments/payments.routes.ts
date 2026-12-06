import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/session.js';
import { checkOrigin } from '../../middleware/origin.js';
import { requireReservationOwner } from './payments.policy.js';
import { payReservationSchema } from './payments.schemas.js';
import { payReservation } from './payments.controller.js';

const router = Router({ mergeParams: true });

// POST /reservations/:id/pay — customer pays a HELD reservation
router.post(
  '/:id/pay',
  requireAuth,
  checkOrigin,
  validate(payReservationSchema),
  requireReservationOwner(),
  payReservation
);

export default router;
