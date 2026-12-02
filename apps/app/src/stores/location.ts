import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** line: street/place name · secondary: area, city · detail: house/flat typed by the user */
export type DeliveryAddress = { line: string; secondary?: string; detail?: string; lat: number; lng: number };

type LocationState = {
  address: DeliveryAddress | null;
  /** true once we've tried GPS on first launch (so we don't keep prompting) */
  autoDetected: boolean;
  setAddress: (a: DeliveryAddress) => void;
  markAutoDetected: () => void;
};

export const useDeliveryLocation = create<LocationState>()(
  persist(
    (set) => ({
      address: null,
      autoDetected: false,
      setAddress: (address) => set({ address }),
      markAutoDetected: () => set({ autoDetected: true }),
    }),
    { name: 'foodiac.location', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
