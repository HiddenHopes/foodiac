import { useEffect } from 'react';
import * as Location from 'expo-location';
import { create } from 'zustand';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/stores/auth';
import type { LatLng } from '@/lib/types';

type RiderState = {
  online: boolean;
  fix: (LatLng & { heading: number | null; at: number }) | null;
  error: string | null;
  setOnline: (v: boolean) => void;
};

export const useRiderState = create<RiderState>((set) => ({
  online: false,
  fix: null,
  error: null,
  setOnline: (online) => set({ online, error: null }),
}));

/**
 * While the rider is online, stream foreground GPS fixes over the socket.
 * The server fans them out to customers tracking the rider's active orders.
 * (Background tracking needs a dev build + expo-task-manager; see README.)
 */
export function useRiderTracking() {
  const online = useRiderState((s) => s.online);
  const token = useAuth((s) => s.token);

  useEffect(() => {
    if (!online || !token) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;

    void (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        useRiderState.setState({ online: false, error: 'Location permission is required to go online' });
        return;
      }
      const socket = getSocket(token);
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 3000, distanceInterval: 8 },
        (pos) => {
          const heading = pos.coords.heading != null && pos.coords.heading >= 0 ? pos.coords.heading : null;
          const fix = { lat: pos.coords.latitude, lng: pos.coords.longitude, heading };
          useRiderState.setState({ fix: { ...fix, at: Date.now() } });
          socket.emit('rider:location', fix);
        },
        (reason) => useRiderState.setState({ error: String(reason) }),
      );
      if (cancelled) sub.remove();
    })();

    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [online, token]);
}
