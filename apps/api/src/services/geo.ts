/**
 * Free, key-less map services, proxied through the API so we can:
 *  - send a proper User-Agent (required by OSM usage policies)
 *  - cache aggressively and rate-limit to stay a good citizen
 *  - swap providers (e.g. self-hosted OSRM/Photon) without touching the apps
 */
import { env } from '../env.js';
import { TtlCache } from '../lib/cache.js';
import { estimateEtaSeconds, haversine, type LatLng } from '../lib/geo.js';

export type Place = { id: string; label: string; secondary: string; lat: number; lng: number };
export type Route = {
  coordinates: [number, number][]; // [lng, lat]
  distanceMeters: number;
  durationSeconds: number;
  source: 'osrm' | 'fallback';
};

const searchCache = new TtlCache<Place[]>(1000 * 60 * 60 * 24, 2000);
const reverseCache = new TtlCache<Place>(1000 * 60 * 60 * 24, 5000);
const routeCache = new TtlCache<Route>(1000 * 60 * 30, 2000);

async function getJson<T>(url: string, timeoutMs = 8000): Promise<T> {
  const res = await fetch(url, {
    headers: { 'User-Agent': env.GEO_USER_AGENT, Accept: 'application/json', 'Accept-Language': 'en' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} from ${new URL(url).host}`);
  return (await res.json()) as T;
}

/** Simple serial queue so we never exceed ~1 req/s to Nominatim (its usage policy). */
let nominatimChain: Promise<unknown> = Promise.resolve();
function nominatimThrottle<T>(fn: () => Promise<T>): Promise<T> {
  const run = nominatimChain.then(fn, fn);
  nominatimChain = run.catch(() => undefined).then(() => new Promise((r) => setTimeout(r, 1100)));
  return run;
}

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | number | undefined>;
};

function photonLabel(p: PhotonFeature['properties']): { label: string; secondary: string } {
  const street = [p.housenumber, p.street].filter(Boolean).join(' ');
  const label = String(p.name ?? (street || p.district || p.city || 'Pinned location'));
  const secondary = [p.name && street ? street : undefined, p.district, p.city, p.country]
    .filter((x, i, arr) => x && arr.indexOf(x) === i && x !== label)
    .join(', ');
  return { label, secondary };
}

export async function searchPlaces(q: string, near?: LatLng): Promise<Place[]> {
  const key = `${q.toLowerCase()}|${near ? `${near.lat.toFixed(2)},${near.lng.toFixed(2)}` : ''}`;
  const cached = searchCache.get(key);
  if (cached) return cached;

  const url = new URL('/api/', env.PHOTON_URL);
  url.searchParams.set('q', q);
  url.searchParams.set('limit', '8');
  url.searchParams.set('lang', 'en');
  if (near) {
    url.searchParams.set('lat', String(near.lat));
    url.searchParams.set('lon', String(near.lng));
  }
  const data = await getJson<{ features: PhotonFeature[] }>(url.toString());
  const places = data.features.map((f, i) => {
    const [lng, lat] = f.geometry.coordinates;
    return { id: String(f.properties.osm_id ?? i), ...photonLabel(f.properties), lat, lng };
  });
  searchCache.set(key, places);
  return places;
}

export async function reverseGeocode(at: LatLng): Promise<Place> {
  const key = `${at.lat.toFixed(5)},${at.lng.toFixed(5)}`;
  const cached = reverseCache.get(key);
  if (cached) return cached;

  let place: Place;
  try {
    const url = new URL('/reverse', env.NOMINATIM_URL);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('lat', String(at.lat));
    url.searchParams.set('lon', String(at.lng));
    url.searchParams.set('zoom', '18');
    url.searchParams.set('addressdetails', '1');
    const data = await nominatimThrottle(() =>
      getJson<{ place_id: number; name?: string; display_name: string; address?: Record<string, string> }>(
        url.toString(),
      ),
    );
    const a = data.address ?? {};
    const street = [a.house_number, a.road].filter(Boolean).join(' ');
    const label = data.name || street || a.neighbourhood || a.suburb || data.display_name.split(',')[0]!;
    const secondary = [a.suburb ?? a.neighbourhood, a.city ?? a.town ?? a.village, a.country]
      .filter((x) => x && x !== label)
      .join(', ');
    place = { id: String(data.place_id), label, secondary, lat: at.lat, lng: at.lng };
  } catch {
    // Fallback: Photon reverse geocoder
    const url = new URL('/reverse', env.PHOTON_URL);
    url.searchParams.set('lat', String(at.lat));
    url.searchParams.set('lon', String(at.lng));
    const data = await getJson<{ features: PhotonFeature[] }>(url.toString());
    const f = data.features[0];
    place = f
      ? { id: String(f.properties.osm_id ?? key), ...photonLabel(f.properties), lat: at.lat, lng: at.lng }
      : { id: key, label: 'Pinned location', secondary: key, lat: at.lat, lng: at.lng };
  }
  reverseCache.set(key, place);
  return place;
}

export async function getRoute(from: LatLng, to: LatLng): Promise<Route> {
  const key = `${from.lat.toFixed(4)},${from.lng.toFixed(4)}>${to.lat.toFixed(4)},${to.lng.toFixed(4)}`;
  const cached = routeCache.get(key);
  if (cached) return cached;

  try {
    const url = `${env.OSRM_URL}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const data = await getJson<{
      code: string;
      routes: { geometry: { coordinates: [number, number][] }; distance: number; duration: number }[];
    }>(url);
    const r = data.routes[0];
    if (data.code !== 'Ok' || !r) throw new Error(`OSRM: ${data.code}`);
    const route: Route = {
      coordinates: r.geometry.coordinates,
      distanceMeters: Math.round(r.distance),
      // OSRM car speeds are optimistic for city two-wheelers in traffic; pad a bit.
      durationSeconds: Math.round(r.duration * 1.2),
      source: 'osrm',
    };
    routeCache.set(key, route);
    return route;
  } catch {
    // Graceful degradation: straight line + heuristic ETA (not cached so we retry OSRM next time)
    return {
      coordinates: [
        [from.lng, from.lat],
        [to.lng, to.lat],
      ],
      distanceMeters: Math.round(haversine(from, to)),
      durationSeconds: estimateEtaSeconds(from, to),
      source: 'fallback',
    };
  }
}
