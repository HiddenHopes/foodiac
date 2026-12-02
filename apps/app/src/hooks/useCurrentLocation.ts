import { useCallback, useState } from 'react';
import * as Location from 'expo-location';
import type { LatLng } from '@/lib/types';

/** One-shot GPS fix with permission handling. */
export function useCurrentLocation() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locate = useCallback(async (): Promise<LatLng | null> => {
    setLoading(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Location permission denied');
        return null;
      }
      const last = await Location.getLastKnownPositionAsync().catch(() => null);
      const pos =
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null)) ?? last;
      if (!pos) {
        setError('Could not determine your location');
        return null;
      }
      return { lat: pos.coords.latitude, lng: pos.coords.longitude };
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { locate, loading, error };
}
