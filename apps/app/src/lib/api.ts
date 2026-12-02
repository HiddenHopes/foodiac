import { API_URL } from '@/config';
import type { Order, OrderStatus, Place, RestaurantDetail, RestaurantSummary, Role, Route, User } from './types';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const setApiToken = (t: string | null) => {
  authToken = t;
};
export const setOnUnauthorized = (fn: () => void) => {
  onUnauthorized = fn;
};

type Query = Record<string, string | number | undefined | null>;

async function request<T>(method: string, path: string, opts: { body?: unknown; query?: Query } = {}): Promise<T> {
  const url = new URL(API_URL + path);
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v != null && v !== '') url.searchParams.set(k, String(v));

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method,
      headers: {
        Accept: 'application/json',
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, `Can't reach Foodiac servers. Check your connection. (${API_URL})`);
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string; details?: unknown };
  if (!res.ok) {
    if (res.status === 401 && authToken) onUnauthorized?.();
    const detail = Array.isArray(data.details) ? (data.details[0] as { message?: string })?.message : undefined;
    throw new ApiError(res.status, detail ? `${data.error}: ${detail}` : (data.error ?? 'Request failed'), data.details);
  }
  return data as T;
}

export const api = {
  // auth
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('POST', '/auth/login', { body: { email, password } }),
  register: (body: { name: string; email: string; password: string; phone?: string; role: Exclude<Role, 'RESTAURANT' | 'ADMIN'> }) =>
    request<{ token: string; user: User }>('POST', '/auth/register', { body }),
  me: () => request<{ user: User }>('GET', '/auth/me'),
  updateMe: (body: { name?: string; phone?: string }) => request<{ user: User }>('PATCH', '/auth/me', { body }),

  // catalogue
  restaurants: (q: { q?: string; cuisine?: string; lat?: number; lng?: number }) =>
    request<{ restaurants: RestaurantSummary[] }>('GET', '/restaurants', { query: q }),
  cuisines: () => request<{ cuisines: { name: string; count: number }[] }>('GET', '/restaurants/cuisines'),
  restaurant: (id: string) => request<{ restaurant: RestaurantDetail }>('GET', `/restaurants/${id}`),

  // orders
  placeOrder: (body: {
    restaurantId: string;
    items: { menuItemId: string; quantity: number }[];
    address: { line: string; lat: number; lng: number };
    note?: string;
  }) => request<{ order: Order }>('POST', '/orders', { body }),
  orders: (scope: 'active' | 'past' | 'all' = 'all') => request<{ orders: Order[] }>('GET', '/orders', { query: { scope } }),
  order: (id: string) => request<{ order: Order }>('GET', `/orders/${id}`),
  cancelOrder: (id: string) => request<{ order: Order }>('POST', `/orders/${id}/cancel`),

  // rider
  availableJobs: () => request<{ orders: Order[] }>('GET', '/rider/available'),
  claimJob: (id: string) => request<{ order: Order }>('POST', `/rider/orders/${id}/claim`),
  riderStatus: (id: string, status: 'PICKED_UP' | 'DELIVERED') =>
    request<{ order: Order }>('POST', `/rider/orders/${id}/status`, { body: { status } }),

  // restaurant partner
  partnerRestaurants: () =>
    request<{ restaurants: { id: string; name: string; emoji: string; coverColor: string; isOpen: boolean; address: string }[] }>(
      'GET',
      '/partner/restaurants',
    ),
  setOpen: (id: string, isOpen: boolean) => request('POST', `/partner/restaurants/${id}/open`, { body: { isOpen } }),
  partnerStatus: (id: string, status: Extract<OrderStatus, 'ACCEPTED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'CANCELLED'>) =>
    request<{ order: Order }>('POST', `/partner/orders/${id}/status`, { body: { status } }),

  // free map services (proxied)
  searchPlaces: (q: string, near?: { lat: number; lng: number }) =>
    request<{ places: Place[] }>('GET', '/geo/search', { query: { q, lat: near?.lat, lng: near?.lng } }),
  reverse: (lat: number, lng: number) => request<{ place: Place }>('GET', '/geo/reverse', { query: { lat, lng } }),
  route: (from: { lat: number; lng: number }, to: { lat: number; lng: number }) =>
    request<{ route: Route }>('GET', '/geo/route', {
      query: { fromLat: from.lat, fromLng: from.lng, toLat: to.lat, toLng: to.lng },
    }),
};
