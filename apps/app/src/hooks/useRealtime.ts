import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/stores/auth';
import type { Order, RiderLocation } from '@/lib/types';

/**
 * Keeps react-query caches fresh from server pushes:
 *  - `order:updated` → patch ['order', id] and invalidate order lists
 *  - `orders:available-changed` → refresh riders' job board
 * Mount once near the root.
 */
export function useRealtimeSync() {
  const token = useAuth((s) => s.token);
  const qc = useQueryClient();
  useEffect(() => {
    if (!token) return;
    const s = getSocket(token);
    const onUpdate = (order: Order) => {
      qc.setQueryData(['order', order.id], { order });
      void qc.invalidateQueries({ queryKey: ['orders'] });
    };
    const onAvailable = () => void qc.invalidateQueries({ queryKey: ['rider', 'available'] });
    s.on('order:updated', onUpdate);
    s.on('orders:available-changed', onAvailable);
    return () => {
      s.off('order:updated', onUpdate);
      s.off('orders:available-changed', onAvailable);
    };
  }, [token, qc]);
}

/** Subscribe to a single order's room and stream the rider's live position. */
export function useLiveOrder(orderId: string | undefined, initial?: Order['riderLocation']) {
  const token = useAuth((s) => s.token);
  const [rider, setRider] = useState<RiderLocation | null>(null);

  useEffect(() => {
    if (!token || !orderId) return;
    const s = getSocket(token);
    const subscribe = () => s.emit('order:subscribe', orderId);
    const onLoc = (loc: RiderLocation) => {
      if (loc.orderId === orderId) setRider(loc);
    };
    subscribe();
    s.on('connect', subscribe); // re-join the room after reconnects
    s.on('rider:location', onLoc);
    return () => {
      s.emit('order:unsubscribe', orderId);
      s.off('connect', subscribe);
      s.off('rider:location', onLoc);
    };
  }, [token, orderId]);

  if (rider) return rider;
  if (initial && orderId) return { orderId, ...initial, at: initial.at ?? '', etaSeconds: null } as RiderLocation;
  return null;
}
