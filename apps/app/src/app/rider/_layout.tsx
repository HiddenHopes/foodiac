import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/stores/auth';
import { useRiderTracking } from '@/hooks/useRiderTracking';
import { colors } from '@/theme';

export default function RiderLayout() {
  const user = useAuth((s) => s.user);
  useRiderTracking();
  if (!user) return <Redirect href="/login" />;
  if (user.role !== 'RIDER' && user.role !== 'ADMIN') return <Redirect href="/" />;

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
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="delivery/[id]" options={{ title: 'Delivery' }} />
    </Stack>
  );
}
