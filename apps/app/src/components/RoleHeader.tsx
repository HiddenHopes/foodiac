import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/stores/auth';
import { Pelican } from './Pelican';
import { colors, space } from '@/theme';

/** Compact branded header for the rider & partner apps. */
export function RoleHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const insets = useSafeAreaInsets();
  const signOut = useAuth((s) => s.signOut);
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + space.sm }]}>
      <Pelican size={44} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
      </View>
      <Pressable onPress={() => void signOut()} hitSlop={10} accessibilityLabel="Sign out" style={styles.out}>
        <Ionicons name="log-out-outline" size={22} color={colors.white} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.ocean,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
  },
  title: { color: colors.white, fontSize: 18, fontWeight: '800' },
  sub: { color: '#CFE3EE', fontSize: 12 },
  out: { padding: 6 },
});
