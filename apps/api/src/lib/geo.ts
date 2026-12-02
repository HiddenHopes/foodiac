export type LatLng = { lat: number; lng: number };

const R = 6371e3;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in meters. */
export function haversine(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Initial bearing from a to b in degrees (0 = north). */
export function bearing(a: LatLng, b: LatLng): number {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Rough urban ETA when no routing engine result is available (≈ 20 km/h, 1.3 detour factor). */
export function estimateEtaSeconds(from: LatLng, to: LatLng): number {
  return Math.round((haversine(from, to) * 1.3) / (20_000 / 3600));
}

/** Resample a polyline ([lng,lat] pairs) into points spaced ~`step` meters apart. */
export function resample(coords: [number, number][], step: number): LatLng[] {
  const pts = coords.map(([lng, lat]) => ({ lat, lng }));
  if (pts.length < 2) return pts;
  const out: LatLng[] = [pts[0]!];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const seg = haversine(a, b);
    if (seg === 0) continue;
    let d = step - carry;
    while (d <= seg) {
      const t = d / seg;
      out.push({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t });
      d += step;
    }
    carry = seg - (d - step);
  }
  out.push(pts[pts.length - 1]!);
  return out;
}
