import type { LatLng } from './types';

const rad = (d: number) => (d * Math.PI) / 180;

export function haversine(a: LatLng, b: LatLng) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371e3 * Math.asin(Math.sqrt(h));
}

/**
 * Remaining part of a route ([lng,lat][]) from the vertex closest to `pos` onward,
 * starting exactly at `pos` — so the line "shrinks" behind the rider.
 */
export function remainingRoute(route: [number, number][], pos: LatLng): [number, number][] {
  if (route.length < 2) return route;
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < route.length; i++) {
    const d = haversine(pos, { lng: route[i]![0], lat: route[i]![1] });
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // rider is far off the planned route (detour) — just draw the planned route
  if (bestD > 300) return route;
  return [[pos.lng, pos.lat], ...route.slice(best + 1)];
}
