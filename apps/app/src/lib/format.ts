import { CURRENCY } from '@/config';
import type { OrderStatus } from './types';

export const money = (n: number) => `${CURRENCY}${n.toLocaleString('en-US')}`;

export const distance = (m: number | null | undefined) =>
  m == null ? '' : m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;

export const minutes = (seconds: number | null | undefined) => {
  if (seconds == null) return '—';
  const m = Math.max(1, Math.round(seconds / 60));
  return `${m} min`;
};

export const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export const STATUS_META: Record<OrderStatus, { label: string; customer: string; emoji: string; step: number }> = {
  PLACED: { label: 'Placed', customer: 'Waiting for the restaurant to confirm', emoji: '🧾', step: 0 },
  ACCEPTED: { label: 'Accepted', customer: 'Restaurant confirmed your order', emoji: '👍', step: 1 },
  PREPARING: { label: 'Preparing', customer: 'Your food is being prepared', emoji: '👩‍🍳', step: 2 },
  READY_FOR_PICKUP: { label: 'Ready', customer: 'Food is packed, rider is on the way to pick it up', emoji: '🛍️', step: 3 },
  PICKED_UP: { label: 'On the way', customer: 'Your rider is flying over with your food', emoji: '🛵', step: 4 },
  DELIVERED: { label: 'Delivered', customer: 'Enjoy your meal!', emoji: '🎉', step: 5 },
  CANCELLED: { label: 'Cancelled', customer: 'This order was cancelled', emoji: '✖️', step: -1 },
};

export const isActive = (s: OrderStatus) => s !== 'DELIVERED' && s !== 'CANCELLED';
