import type { Server } from 'socket.io';
import type { OrderDTO } from './services/orders.js';

/**
 * Thin event hub over Socket.IO rooms. Kept separate from the socket server so domain
 * services can emit without importing the transport (and to avoid import cycles).
 * For horizontal scaling plug in @socket.io/redis-adapter (free Upstash Redis).
 */
let io: Server | null = null;
export const setIo = (server: Server) => {
  io = server;
};

export const rooms = {
  user: (id: string) => `user:${id}`,
  order: (id: string) => `order:${id}`,
  restaurant: (id: string) => `restaurant:${id}`,
  riders: 'riders',
};

export type RiderLocationEvent = {
  orderId: string;
  lat: number;
  lng: number;
  heading: number | null;
  etaSeconds: number | null;
  at: string;
};

export function emitOrderUpdated(order: OrderDTO) {
  if (!io) return;
  const targets = [rooms.order(order.id), rooms.user(order.customer.id), rooms.restaurant(order.restaurant.id)];
  if (order.rider) targets.push(rooms.user(order.rider.id));
  io.to(targets).emit('order:updated', order);
  // Riders' "available jobs" list changes whenever an unassigned order moves.
  io.to(rooms.riders).emit('orders:available-changed', { orderId: order.id });
}

export function emitRiderLocation(evt: RiderLocationEvent) {
  io?.to(rooms.order(evt.orderId)).emit('rider:location', evt);
}
