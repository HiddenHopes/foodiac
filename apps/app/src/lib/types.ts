export type Role = 'CUSTOMER' | 'RIDER' | 'RESTAURANT' | 'ADMIN';

export type User = { id: string; name: string; email: string; phone: string | null; role: Role };

export type LatLng = { lat: number; lng: number };

export type RestaurantSummary = {
  id: string;
  slug: string;
  name: string;
  description: string;
  cuisine: string;
  tags: string[];
  emoji: string;
  coverColor: string;
  imageUrl: string | null;
  rating: number;
  ratingCount: number;
  priceLevel: number;
  deliveryFee: number;
  minOrder: number;
  etaMin: number;
  etaMax: number;
  address: string;
  lat: number;
  lng: number;
  isOpen: boolean;
  distanceMeters?: number | null;
};

export type MenuItem = {
  id: string;
  name: string;
  description: string;
  price: number;
  emoji: string;
  imageUrl: string | null;
  isPopular: boolean;
};

export type RestaurantDetail = RestaurantSummary & {
  categories: { id: string; name: string; items: MenuItem[] }[];
};

export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'PICKED_UP'
  | 'DELIVERED'
  | 'CANCELLED';

export type Order = {
  id: string;
  code: string;
  status: OrderStatus;
  paymentMethod: 'CASH_ON_DELIVERY';
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  total: number;
  note: string | null;
  drop: { line: string; lat: number; lng: number };
  riderLocation: { lat: number; lng: number; heading: number | null; at: string | null } | null;
  restaurant: { id: string; name: string; emoji: string; coverColor: string; address: string; lat: number; lng: number };
  customer: { id: string; name: string; phone: string | null };
  rider: { id: string; name: string; phone: string | null; isBot: boolean } | null;
  items: { id: string; menuItemId: string; name: string; emoji: string; price: number; quantity: number }[];
  events: { status: OrderStatus; at: string }[];
  createdAt: string;
  updatedAt: string;
};

export type Place = { id: string; label: string; secondary: string; lat: number; lng: number };

export type Route = {
  coordinates: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  source: 'osrm' | 'fallback';
};

export type RiderLocation = {
  orderId: string;
  lat: number;
  lng: number;
  heading: number | null;
  etaSeconds: number | null;
  at: string;
};
