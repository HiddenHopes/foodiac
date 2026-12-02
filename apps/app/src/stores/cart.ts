import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { MenuItem, RestaurantSummary } from '@/lib/types';

export type CartRestaurant = Pick<
  RestaurantSummary,
  'id' | 'name' | 'emoji' | 'coverColor' | 'deliveryFee' | 'minOrder' | 'etaMin' | 'etaMax' | 'lat' | 'lng'
>;
export type CartLine = { item: Pick<MenuItem, 'id' | 'name' | 'price' | 'emoji'>; quantity: number };

type CartState = {
  restaurant: CartRestaurant | null;
  lines: CartLine[];
  note: string;
  /** Returns false if the item belongs to another restaurant (caller should confirm & `replaceWith`). */
  add: (restaurant: CartRestaurant, item: CartLine['item']) => boolean;
  replaceWith: (restaurant: CartRestaurant, item: CartLine['item']) => void;
  increment: (itemId: string) => void;
  decrement: (itemId: string) => void;
  setNote: (note: string) => void;
  clear: () => void;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      restaurant: null,
      lines: [],
      note: '',
      add: (restaurant, item) => {
        const s = get();
        if (s.restaurant && s.restaurant.id !== restaurant.id && s.lines.length) return false;
        const existing = s.lines.find((l) => l.item.id === item.id);
        set({
          restaurant,
          lines: existing
            ? s.lines.map((l) => (l.item.id === item.id ? { ...l, quantity: l.quantity + 1 } : l))
            : [...s.lines, { item, quantity: 1 }],
        });
        return true;
      },
      replaceWith: (restaurant, item) => set({ restaurant, lines: [{ item, quantity: 1 }], note: '' }),
      increment: (id) => set((s) => ({ lines: s.lines.map((l) => (l.item.id === id ? { ...l, quantity: l.quantity + 1 } : l)) })),
      decrement: (id) =>
        set((s) => {
          const lines = s.lines
            .map((l) => (l.item.id === id ? { ...l, quantity: l.quantity - 1 } : l))
            .filter((l) => l.quantity > 0);
          return { lines, restaurant: lines.length ? s.restaurant : null };
        }),
      setNote: (note) => set({ note }),
      clear: () => set({ restaurant: null, lines: [], note: '' }),
    }),
    { name: 'foodiac.cart', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
export const cartSubtotal = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity * l.item.price, 0);
export const PLATFORM_FEE = 15;
