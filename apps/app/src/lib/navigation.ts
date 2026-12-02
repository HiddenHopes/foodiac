import { router, type Href } from 'expo-router';
import type { Role } from './types';

/** Where each role lands after signing in. */
export function homeFor(role: Role): Href {
  if (role === 'RIDER') return '/rider';
  if (role === 'RESTAURANT') return '/partner';
  return '/';
}

export function afterAuth(role: Role, next?: string) {
  if (router.canDismiss()) router.dismissAll();
  if (next && role === 'CUSTOMER') router.replace(next as Href);
  else router.replace(homeFor(role));
}
