/**
 * Demo autopilot ("Pelly the bot pelican").
 *
 * When SIMULATE_DELIVERY=true, any step nobody acts on is advanced automatically:
 *   PLACED → ACCEPTED → PREPARING → READY_FOR_PICKUP  (restaurant steps, if the partner is idle)
 *   a bot rider is assigned if no human rider claims the order, rides to the restaurant,
 *   picks up, then follows the real OSRM road route to the customer → DELIVERED.
 *
 * Humans always win: a real restaurant partner / rider acting first simply takes over.
 * Timers are in-memory; on boot we resume every active order. In a multi-instance production
 * setup move this to a job queue (e.g. BullMQ + free Upstash Redis).
 */
import { prisma } from '../db.js';
import { env } from '../env.js';
import { bearing, haversine, resample, type LatLng } from '../lib/geo.js';
import { getRoute } from './geo.js';
import { ACTIVE_STATUSES, assignRider, orderHooks, recordRiderLocation, transitionOrder } from './orders.js';
import type { OrderStatus } from '../db.js';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const running = new Set<string>();
const driving = new Set<string>();

const DELAYS: Partial<Record<OrderStatus, number>> = {
  PLACED: 8_000, // restaurant has 8s to accept before autopilot does
  ACCEPTED: 5_000,
  PREPARING: 25_000,
};
const RIDER_GRACE_MS = 6_000; // humans get a head start to claim the job
const TICK_MS = 1_000;

let botId: string | null = null;
async function getBotRider() {
  if (botId) return botId;
  const bot = await prisma.user.findFirst({ where: { isBot: true, role: 'RIDER' }, select: { id: true } });
  botId = bot?.id ?? null;
  return botId;
}

async function current(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      riderId: true,
      riderLat: true,
      riderLng: true,
      dropLat: true,
      dropLng: true,
      updatedAt: true,
      rider: { select: { isBot: true } },
      restaurant: { select: { lat: true, lng: true } },
    },
  });
}

/** Animate the bot along the road network between two points. Returns when arrived. */
async function drive(orderId: string, riderId: string, from: LatLng, to: LatLng, ticks: number, stillValid: () => Promise<boolean>) {
  const route = await getRoute(from, to);
  const step = Math.max(8, route.distanceMeters / ticks);
  const pts = resample(route.coordinates, step);
  for (let i = 0; i < pts.length; i++) {
    if (i % 5 === 0 && !(await stillValid())) return false;
    const p = pts[i]!;
    const next = pts[Math.min(i + 1, pts.length - 1)]!;
    const remainingTicks = pts.length - 1 - i;
    await recordRiderLocation(
      riderId,
      { ...p, heading: haversine(p, next) > 0.5 ? bearing(p, next) : null },
      { orderId, etaSeconds: Math.round((remainingTicks * TICK_MS) / 1000) },
    );
    await sleep(TICK_MS);
  }
  return true;
}

/** Spawn a point ~1.2 km away from the restaurant for the bot to start from. */
function nearby(p: LatLng): LatLng {
  const angle = Math.random() * Math.PI * 2;
  const d = 0.011; // ≈ 1.2 km in degrees latitude
  return { lat: p.lat + Math.sin(angle) * d, lng: p.lng + (Math.cos(angle) * d) / Math.cos((p.lat * Math.PI) / 180) };
}

async function botRide(orderId: string) {
  if (driving.has(orderId)) return;
  driving.add(orderId);
  try {
    const o = await current(orderId);
    if (!o?.riderId || !o.rider?.isBot) return;
    const riderId = o.riderId;
    const pickup = { lat: o.restaurant.lat, lng: o.restaurant.lng };
    const drop = { lat: o.dropLat, lng: o.dropLng };
    const start = o.riderLat != null && o.riderLng != null ? { lat: o.riderLat, lng: o.riderLng } : nearby(pickup);

    if (o.status !== 'PICKED_UP') {
      // Leg 1: to the restaurant (while the food is being prepared)
      if (haversine(start, pickup) > 30) {
        await drive(orderId, riderId, start, pickup, 25, async () => {
          const c = await current(orderId);
          return !!c && c.riderId === riderId && c.status !== 'CANCELLED';
        });
      }
      // wait for the food
      for (;;) {
        const c = await current(orderId);
        if (!c || c.riderId !== riderId || c.status === 'CANCELLED') return;
        if (c.status === 'READY_FOR_PICKUP') {
          await sleep(3000);
          await transitionOrder(orderId, 'PICKED_UP', 'system');
          break;
        }
        if (c.status === 'PICKED_UP') break;
        await recordRiderLocation(riderId, { ...pickup, heading: null }, { orderId });
        await sleep(2000);
      }
    }

    // Leg 2: restaurant → customer along the road network
    const c = await current(orderId);
    const from = c?.riderLat != null && c.riderLng != null ? { lat: c.riderLat, lng: c.riderLng } : pickup;
    const arrived = await drive(orderId, riderId, from, drop, 70, async () => {
      const x = await current(orderId);
      return !!x && x.status === 'PICKED_UP' && x.riderId === riderId;
    });
    if (arrived) {
      await sleep(2000);
      await transitionOrder(orderId, 'DELIVERED', 'system');
    }
  } catch (err) {
    console.warn(`[autopilot] bot ride for ${orderId} stopped:`, (err as Error).message);
  } finally {
    driving.delete(orderId);
  }
}

/** Advance a single order until it's finished or a human takes over the remaining steps. */
async function autopilot(orderId: string) {
  if (running.has(orderId)) return;
  running.add(orderId);
  try {
    const NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
      PLACED: 'ACCEPTED',
      ACCEPTED: 'PREPARING',
      PREPARING: 'READY_FOR_PICKUP',
    };
    for (;;) {
      const o = await current(orderId);
      if (!o || !ACTIVE_STATUSES.includes(o.status)) return;
      if (o.riderId && !o.rider?.isBot && (o.status === 'READY_FOR_PICKUP' || o.status === 'PICKED_UP')) {
        return; // a human rider owns the rest of the journey
      }

      // Wait in this status, polling so humans can act, and dispatch a bot rider if nobody claims it.
      const enteredAt = Date.now();
      const delay = DELAYS[o.status] ?? Infinity;
      for (;;) {
        await sleep(1500);
        const c = await current(orderId);
        if (!c || c.status !== o.status) break; // someone (human or bot) moved it on
        if (c.riderId && c.rider?.isBot) void botRide(orderId);
        const waited = Date.now() - enteredAt;
        if (!c.riderId && (c.status === 'PREPARING' || c.status === 'READY_FOR_PICKUP') && waited >= RIDER_GRACE_MS) {
          const bot = await getBotRider();
          if (bot) await assignRider(orderId, bot).catch(() => undefined);
        }
        if (c.riderId && !c.rider?.isBot && c.status === 'READY_FOR_PICKUP') break;
        if (waited >= delay && NEXT[c.status]) {
          await transitionOrder(orderId, NEXT[c.status]!, 'system').catch(() => undefined);
          break;
        }
        if (c.status === 'PICKED_UP' && !c.rider?.isBot) return;
      }
    }
  } catch (err) {
    console.warn(`[autopilot] ${orderId} stopped:`, (err as Error).message);
  } finally {
    running.delete(orderId);
  }
}

export async function startSimulator() {
  if (!env.SIMULATE_DELIVERY) return;
  orderHooks.onChange = (order) => {
    if (ACTIVE_STATUSES.includes(order.status)) void autopilot(order.id);
  };
  const active = await prisma.order.findMany({ where: { status: { in: ACTIVE_STATUSES } }, select: { id: true } });
  for (const o of active) void autopilot(o.id);
  console.log(`🐦 Autopilot enabled — resumed ${active.length} active order(s)`);
}
