import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/stores/auth';
import { homeFor } from '@/lib/navigation';
import { colors } from '@/theme';

/** Customer area — browsable without an account; riders/partners are sent to their own apps. */
export default function CustomerLayout() {
  const role = useAuth((s) => s.user?.role);
  if (role === 'RIDER' || role === 'RESTAURANT') return <Redirect href={homeFor(role)} />;

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.sand },
        headerTintColor: colors.ocean,
        headerTitleStyle: { fontWeight: '800' },
        contentStyle: { backgroundColor: colors.sand },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="restaurant/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="cart" options={{ title: 'Your pouch' }} />
      <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
      <Stack.Screen name="address" options={{ title: 'Delivery location', presentation: 'modal' }} />
      <Stack.Screen name="order/[id]" options={{ title: 'Track order' }} />
    </Stack>
  );
}
