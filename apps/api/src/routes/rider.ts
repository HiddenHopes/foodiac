import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { currentUser, requireAuth, requireRole } from '../auth.js';
import { parse } from '../lib/http.js';
import {
  CLAIMABLE_STATUSES,
  assignRider,
  orderInclude,
  recordRiderLocation,
  toOrderDTO,
  transitionOrder,
} from '../services/orders.js';

export const riderRouter = Router();
riderRouter.use(requireAuth, requireRole('RIDER'));

/** Unassigned jobs a rider can claim. */
riderRouter.get('/available', async (_req, res) => {
  const orders = await prisma.order.findMany({
    where: { riderId: null, status: { in: CLAIMABLE_STATUSES } },
    include: orderInclude,
    orderBy: { createdAt: 'asc' },
    take: 30,
  });
  res.json({ orders: orders.map(toOrderDTO) });
});

riderRouter.post('/orders/:id/claim', async (req, res) => {
  const order = await assignRider(req.params.id as string, currentUser(req).id);
  res.json({ order });
});

const statusSchema = z.object({ status: z.enum(['PICKED_UP', 'DELIVERED']) });

riderRouter.post('/orders/:id/status', async (req, res) => {
  const { status } = parse(statusSchema, req.body);
  const order = await transitionOrder(req.params.id as string, status, currentUser(req));
  res.json({ order });
});

const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  heading: z.number().nullable().optional(),
});

/** HTTP fallback for location updates (sockets are preferred). */
riderRouter.post('/location', async (req, res) => {
  const loc = parse(locationSchema, req.body);
  const updated = await recordRiderLocation(currentUser(req).id, loc);
  res.json({ ok: true, orders: updated });
});
