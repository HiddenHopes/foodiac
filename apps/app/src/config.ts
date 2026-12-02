import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * API base URL.
 * - Set EXPO_PUBLIC_API_URL for deployed builds (e.g. https://foodiac-api.onrender.com).
 * - In development on a phone (Expo Go / dev build) we reuse the Metro host IP so the
 *   device can reach the API running on your computer at port 4000.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') return `${window.location.protocol}//${window.location.hostname}:4000`;
    return 'http://localhost:4000';
  }
  const hostUri = Constants.expoConfig?.hostUri; // e.g. "192.168.0.12:8081"
  const host = hostUri?.split(':')[0];
  if (host) return `http://${host}:4000`;
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
}

export const API_URL = resolveApiUrl();

/** Free vector tiles from OpenFreeMap — no API key, no usage limits. */
export const MAP_STYLE_URL =
  process.env.EXPO_PUBLIC_MAP_STYLE_URL ?? 'https://tiles.openfreemap.org/styles/liberty';

/** Fallback location when GPS is unavailable/denied: Banani, Dhaka. */
export const DEFAULT_LOCATION = { lat: 23.7904, lng: 90.4045, line: 'Banani, Dhaka' };

export const CURRENCY = '৳';
