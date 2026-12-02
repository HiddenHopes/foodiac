import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { currentUser, requireAuth, requireRole } from '../auth.js';
import { forbidden, notFound, parse } from '../lib/http.js';
import { transitionOrder } from '../services/orders.js';

/** Restaurant partner endpoints. */
export const partnerRouter = Router();
partnerRouter.use(requireAuth, requireRole('RESTAURANT'));

partnerRouter.get('/restaurants', async (req, res) => {
  const restaurants = await prisma.restaurant.findMany({
    where: { ownerId: currentUser(req).id },
    select: { id: true, name: true, emoji: true, coverColor: true, isOpen: true, address: true },
  });
  res.json({ restaurants });
});

partnerRouter.post('/restaurants/:id/open', async (req, res) => {
  const { isOpen } = parse(z.object({ isOpen: z.boolean() }), req.body);
  const r = await prisma.restaurant.findUnique({ where: { id: req.params.id as string } });
  if (!r) throw notFound();
  if (r.ownerId !== currentUser(req).id) throw forbidden();
  const restaurant = await prisma.restaurant.update({
    where: { id: r.id },
    data: { isOpen },
    select: { id: true, isOpen: true },
  });
  res.json({ restaurant });
});

const statusSchema = z.object({ status: z.enum(['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'CANCELLED']) });

partnerRouter.post('/orders/:id/status', async (req, res) => {
  const { status } = parse(statusSchema, req.body);
  const order = await transitionOrder(req.params.id as string, status, currentUser(req));
  res.json({ order });
});
