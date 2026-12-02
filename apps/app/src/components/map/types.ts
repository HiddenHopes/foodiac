import type { StyleProp, ViewStyle } from 'react-native';
import type { LatLng } from '@/lib/types';

export type MapMarker = {
  id: string;
  kind: 'restaurant' | 'home' | 'rider' | 'me';
  lat: number;
  lng: number;
  emoji?: string;
  label?: string;
  heading?: number | null;
};

export type MapViewProps = {
  /** Initial camera (only used on first render). */
  initialCenter: LatLng;
  initialZoom?: number;
  markers?: MapMarker[];
  /** Route polyline as [lng, lat] pairs. */
  route?: [number, number][] | null;
  /** Fit camera to these points whenever `key` changes. */
  fit?: { key: string; points: LatLng[]; padding?: number } | null;
  /** Move camera to this point whenever `key` changes. */
  center?: { key: string; lat: number; lng: number; zoom?: number } | null;
  interactive?: boolean;
  onMoveEnd?: (center: LatLng, byUser: boolean) => void;
  style?: StyleProp<ViewStyle>;
};

export type MapState = {
  type: 'state';
  markers: MapMarker[];
  route: [number, number][] | null;
  fit: MapViewProps['fit'];
  center: MapViewProps['center'];
  interactive: boolean;
};

export type MapEvent =
  | { type: 'ready' }
  | { type: 'moveend'; lat: number; lng: number; user: boolean }
  | { type: 'error'; message: string };
