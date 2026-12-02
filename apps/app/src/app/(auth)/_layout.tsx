import { Stack } from 'expo-router';
import { colors } from '@/theme';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.sand },
        headerTintColor: colors.ocean,
        headerTitle: '',
        contentStyle: { backgroundColor: colors.sand },
      }}
    />
  );
}
