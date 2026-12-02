import { randomBytes } from 'node:crypto';
import { prisma, type OrderStatus, type Prisma, type Role } from '../db.js';
import type { AuthUser } from '../auth.js';
import { emitOrderUpdated, emitRiderLocation } from '../events.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/http.js';
import { estimateEtaSeconds, type LatLng } from '../lib/geo.js';

export const PLATFORM_FEE = 15;

export const orderInclude = {
  restaurant: {
    select: { id: true, name: true, emoji: true, coverColor: true, address: true, lat: true, lng: true, ownerId: true },
  },
  customer: { select: { id: true, name: true, phone: true } },
  rider: { select: { id: true, name: true, phone: true, isBot: true } },
  items: { select: { id: true, menuItemId: true, name: true, emoji: true, price: true, quantity: true } },
  events: { select: { status: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
} satisfies Prisma.OrderInclude;

type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export type OrderDTO = ReturnType<typeof toOrderDTO>;

export function toOrderDTO(o: OrderRow) {
  const { ownerId: _ownerId, ...restaurant } = o.restaurant;
  return {
    id: o.id,
    code: o.code,
    status: o.status,
    paymentMethod: o.paymentMethod,
    subtotal: o.subtotal,
    deliveryFee: o.deliveryFee,
    platformFee: o.platformFee,
    total: o.total,
    note: o.note,
    drop: { line: o.dropLine, lat: o.dropLat, lng: o.dropLng },
    riderLocation:
      o.riderLat != null && o.riderLng != null
        ? { lat: o.riderLat, lng: o.riderLng, heading: o.riderHeading, at: o.riderAt?.toISOString() ?? null }
        : null,
    restaurant,
    customer: o.customer,
    rider: o.rider,
    items: o.items,
    events: o.events.map((e) => ({ status: e.status, at: e.createdAt.toISOString() })),
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  };
}

export const ACTIVE_STATUSES: OrderStatus[] = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP'];
/** Statuses in which an unassigned order can be claimed by a rider. */
export const CLAIMABLE_STATUSES: OrderStatus[] = ['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP'];

type Actor = AuthUser | 'system';

/** Who may move an order from one status to another. */
const TRANSITIONS: Partial<Record<OrderStatus, Partial<Record<OrderStatus, Role[]>>>> = {
  PLACED: { ACCEPTED: ['RESTAURANT'], CANCELLED: ['CUSTOMER', 'RESTAURANT'] },
  ACCEPTED: { PREPARING: ['RESTAURANT'], CANCELLED: ['RESTAURANT'] },
  PREPARING: { READY_FOR_PICKUP: ['RESTAURANT'] },
  READY_FOR_PICKUP: { PICKED_UP: ['RIDER'] },
  PICKED_UP: { DELIVERED: ['RIDER'] },
};

export function newOrderCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  return 'FD-' + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export async function loadOrder(id: string): Promise<OrderRow> {
  const order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
  if (!order) throw notFound('Order not found');
  return order;
}

/** Throws unless the user may see this order. */
export function assertCanView(order: OrderRow, user: AuthUser) {
  if (user.role === 'ADMIN') return;
  if (order.customerId === user.id) return;
  if (order.riderId === user.id) return;
  if (order.restaurant.ownerId === user.id) return;
  if (user.role === 'RIDER' && !order.riderId && CLAIMABLE_STATUSES.includes(order.status)) return;
  throw forbidden('You do not have access to this order');
}

export async function transitionOrder(orderId: string, to: OrderStatus, actor: Actor): Promise<OrderDTO> {
  const order = await loadOrder(orderId);
  const allowed = TRANSITIONS[order.status]?.[to];
  if (!allowed) throw conflict(`Cannot move order from ${order.status} to ${to}`);

  if (actor !== 'system' && actor.role !== 'ADMIN') {
    if (!allowed.includes(actor.role)) throw forbidden(`A ${actor.role.toLowerCase()} cannot do that`);
    if (actor.role === 'CUSTOMER' && order.customerId !== actor.id) throw forbidden();
    if (actor.role === 'RESTAURANT' && order.restaurant.ownerId !== actor.id) throw forbidden();
    if (actor.role === 'RIDER' && order.riderId !== actor.id) throw forbidden('This delivery is not assigned to you');
  }

  // Optimistic concurrency: only update if nobody changed the status meanwhile.
  const { count } = await prisma.order.updateMany({
    where: { id: orderId, status: order.status },
    data: { status: to },
  });
  if (count === 0) throw conflict('Order was updated by someone else, please refresh');
  await prisma.orderEvent.create({ data: { orderId, status: to } });

  const dto = toOrderDTO(await loadOrder(orderId));
  emitOrderUpdated(dto);
  orderHooks.onChange?.(dto);
  return dto;
}

export async function assignRider(orderId: string, riderId: string): Promise<OrderDTO> {
  const { count } = await prisma.order.updateMany({
    where: { id: orderId, riderId: null, status: { in: CLAIMABLE_STATUSES } },
    data: { riderId },
  });
  if (count === 0) throw conflict('This delivery is no longer available');
  const dto = toOrderDTO(await loadOrder(orderId));
  emitOrderUpdated(dto);
  orderHooks.onChange?.(dto);
  return dto;
}

// ---- live rider location -------------------------------------------------------------------

const lastPersisted = new Map<string, number>();
const PERSIST_EVERY_MS = 4000;

/**
 * Record a rider GPS fix. Broadcasts immediately to everyone tracking the rider's active orders
 * and persists to the DB at most every few seconds (so a page refresh shows the latest spot).
 */
export async function recordRiderLocation(
  riderId: string,
  loc: LatLng & { heading?: number | null },
  opts: { orderId?: string; etaSeconds?: number } = {},
) {
  if (!Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) throw badRequest('Invalid coordinates');
  const orders = await prisma.order.findMany({
    where: {
      riderId,
      status: { in: ['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP'] },
      ...(opts.orderId ? { id: opts.orderId } : {}),
    },
    select: { id: true, status: true, dropLat: true, dropLng: true, restaurant: { select: { lat: true, lng: true } } },
  });

  const now = new Date();
  for (const o of orders) {
    const drop = { lat: o.dropLat, lng: o.dropLng };
    const eta =
      opts.etaSeconds ??
      (o.status === 'PICKED_UP'
        ? estimateEtaSeconds(loc, drop)
        : estimateEtaSeconds(loc, o.restaurant) + estimateEtaSeconds(o.restaurant, drop));

    emitRiderLocation({
      orderId: o.id,
      lat: loc.lat,
      lng: loc.lng,
      heading: loc.heading ?? null,
      etaSeconds: eta,
      at: now.toISOString(),
    });

    const last = lastPersisted.get(o.id) ?? 0;
    if (now.getTime() - last >= PERSIST_EVERY_MS) {
      lastPersisted.set(o.id, now.getTime());
      await prisma.order.update({
        where: { id: o.id },
        data: { riderLat: loc.lat, riderLng: loc.lng, riderHeading: loc.heading ?? null, riderAt: now },
      });
    }
  }
  return orders.length;
}

/** Late-bound hooks (the simulator registers here) — avoids an import cycle. */
export const orderHooks: { onChange?: (order: OrderDTO) => void } = {};
