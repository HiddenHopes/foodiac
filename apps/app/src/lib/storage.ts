import * as SecureStore from 'expo-secure-store';

/** Secure key/value storage for secrets (auth token). Native: Keychain / Keystore. */
export const secureStorage = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};
