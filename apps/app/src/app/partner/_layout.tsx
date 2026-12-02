import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/stores/auth';
import { colors } from '@/theme';

export default function PartnerLayout() {
  const user = useAuth((s) => s.user);
  if (!user) return <Redirect href="/login" />;
  if (user.role !== 'RESTAURANT' && user.role !== 'ADMIN') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.sand } }} />;
}
