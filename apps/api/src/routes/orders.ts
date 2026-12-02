import { Router } from 'express';
import { z } from 'zod';
import { prisma, type Prisma } from '../db.js';
import { currentUser, requireAuth, requireRole } from '../auth.js';
import { badRequest, parse } from '../lib/http.js';
import { haversine } from '../lib/geo.js';
import { emitOrderUpdated } from '../events.js';
import {
  ACTIVE_STATUSES,
  PLATFORM_FEE,
  assertCanView,
  loadOrder,
  newOrderCode,
  orderHooks,
  orderInclude,
  toOrderDTO,
  transitionOrder,
} from '../services/orders.js';

export const ordersRouter = Router();
ordersRouter.use(requireAuth);

const MAX_DELIVERY_RADIUS_M = 15_000;

const createSchema = z.object({
  restaurantId: z.string().min(1),
  items: z
    .array(z.object({ menuItemId: z.string().min(1), quantity: z.number().int().min(1).max(50) }))
    .min(1)
    .max(50),
  address: z.object({
    line: z.string().trim().min(3).max(200),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  note: z.string().trim().max(300).optional(),
  paymentMethod: z.enum(['CASH_ON_DELIVERY']).default('CASH_ON_DELIVERY'),
});

ordersRouter.post('/', requireRole('CUSTOMER'), async (req, res) => {
  const user = currentUser(req);
  const body = parse(createSchema, req.body);

  const restaurant = await prisma.restaurant.findUnique({ where: { id: body.restaurantId } });
  if (!restaurant) throw badRequest('Restaurant not found');
  if (!restaurant.isOpen) throw badRequest(`${restaurant.name} is closed right now`);
  if (haversine(restaurant, body.address) > MAX_DELIVERY_RADIUS_M) {
    throw badRequest(`${restaurant.name} doesn't deliver that far (max ${MAX_DELIVERY_RADIUS_M / 1000} km)`);
  }

  // Never trust client prices: re-price from the DB.
  const ids = [...new Set(body.items.map((i) => i.menuItemId))];
  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: ids }, restaurantId: restaurant.id, isAvailable: true },
  });
  const byId = new Map(menuItems.map((m) => [m.id, m]));
  const lines = body.items.map((i) => {
    const m = byId.get(i.menuItemId);
    if (!m) throw badRequest('Some items are no longer available, please review your cart');
    return { menuItemId: m.id, name: m.name, emoji: m.emoji, price: m.price, quantity: i.quantity };
  });
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  if (subtotal < restaurant.minOrder) throw badRequest(`Minimum order is ৳${restaurant.minOrder}`);

  const order = await prisma.order.create({
    data: {
      code: newOrderCode(),
      customerId: user.id,
      restaurantId: restaurant.id,
      subtotal,
      deliveryFee: restaurant.deliveryFee,
      platformFee: PLATFORM_FEE,
      total: subtotal + restaurant.deliveryFee + PLATFORM_FEE,
      note: body.note || null,
      paymentMethod: body.paymentMethod,
      dropLine: body.address.line,
      dropLat: body.address.lat,
      dropLng: body.address.lng,
      items: { create: lines },
      events: { create: { status: 'PLACED' } },
    },
    include: orderInclude,
  });

  const dto = toOrderDTO(order);
  emitOrderUpdated(dto);
  orderHooks.onChange?.(dto);
  res.status(201).json({ order: dto });
});

const listSchema = z.object({
  scope: z.enum(['active', 'past', 'all']).default('all'),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

/** The caller's orders, from their role's point of view. */
ordersRouter.get('/', async (req, res) => {
  const user = currentUser(req);
  const { scope, limit } = parse(listSchema, req.query);
  const statusFilter: Prisma.OrderWhereInput =
    scope === 'active'
      ? { status: { in: ACTIVE_STATUSES } }
      : scope === 'past'
        ? { status: { in: ['DELIVERED', 'CANCELLED'] } }
        : {};
  const roleFilter: Prisma.OrderWhereInput =
    user.role === 'RIDER'
      ? { riderId: user.id }
      : user.role === 'RESTAURANT'
        ? { restaurant: { ownerId: user.id } }
        : user.role === 'ADMIN'
          ? {}
          : { customerId: user.id };
  const orders = await prisma.order.findMany({
    where: { ...roleFilter, ...statusFilter },
    include: orderInclude,
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  res.json({ orders: orders.map(toOrderDTO) });
});

ordersRouter.get('/:id', async (req, res) => {
  const order = await loadOrder(req.params.id as string);
  assertCanView(order, currentUser(req));
  res.json({ order: toOrderDTO(order) });
});

ordersRouter.post('/:id/cancel', async (req, res) => {
  const order = await transitionOrder(req.params.id as string, 'CANCELLED', currentUser(req));
  res.json({ order });
});
