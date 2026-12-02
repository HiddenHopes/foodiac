import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, font, MAX_WIDTH, radius, shadow, space } from '@/theme';
import { Pelican } from './Pelican';

export const tap = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => undefined);
};

type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  title: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  icon?: ReactNode;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
  size?: 'md' | 'lg';
};

export function Button({ title, variant = 'primary', loading, icon, right, style, disabled, size = 'lg', onPress, ...rest }: ButtonProps) {
  const v = buttonVariants[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={(e) => {
        tap();
        onPress?.(e);
      }}
      style={({ pressed }) => [
        styles.btn,
        size === 'md' && styles.btnMd,
        { backgroundColor: v.bg, borderColor: v.border },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 },
        style,
      ]}
      {...rest}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : icon}
      <Text style={[styles.btnText, size === 'md' && { fontSize: 15 }, { color: v.fg }]}>{title}</Text>
      {right}
    </Pressable>
  );
}

const buttonVariants = {
  primary: { bg: colors.beak, fg: colors.white, border: colors.beak },
  secondary: { bg: colors.white, fg: colors.ocean, border: colors.feather },
  ghost: { bg: 'transparent', fg: colors.beakDark, border: 'transparent' },
  danger: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerSoft },
};

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Chip({ label, active, onPress, emoji }: { label: string; active?: boolean; onPress?: () => void; emoji?: string }) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={[styles.chip, active && styles.chipActive]}
    >
      {emoji ? <Text style={{ fontSize: 15 }}>{emoji}</Text> : null}
      <Text style={[styles.chipText, active && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
        style={[styles.input, !!error && { borderColor: colors.danger }]}
        {...props}
      />
      {error ? <Text style={{ color: colors.danger, fontSize: 12 }}>{error}</Text> : null}
    </View>
  );
}

/** Centers content and caps width on large screens (web/tablet). */
export function Container({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }, style]}>{children}</View>;
}

export function EmptyState({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Pelican size={110} />
      <Text style={[font.h3, { textAlign: 'center' }]}>{title}</Text>
      {subtitle ? <Text style={[font.small, { textAlign: 'center' }]}>{subtitle}</Text> : null}
      {action}
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.empty}>
      <ActivityIndicator size="large" color={colors.beak} />
    </View>
  );
}

export function ErrorView({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <EmptyState
      title="Uh-oh, our pelican dropped something"
      subtitle={error instanceof Error ? error.message : 'Something went wrong'}
      action={onRetry ? <Button title="Try again" variant="secondary" size="md" onPress={onRetry} /> : undefined}
    />
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.feather, marginVertical: space.md }} />;
}

export function Badge({ text, tone = 'beak' }: { text: string; tone?: 'beak' | 'sky' | 'success' | 'danger' | 'muted' }) {
  const t = {
    beak: [colors.beakSoft, colors.beakDark],
    sky: [colors.skySoft, colors.sky],
    success: [colors.successSoft, colors.success],
    danger: [colors.dangerSoft, colors.danger],
    muted: [colors.feather, colors.textMuted],
  }[tone];
  return (
    <View style={{ backgroundColor: t[0], paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' }}>
      <Text style={{ color: t[1], fontSize: 12, fontWeight: '700' }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 52,
    paddingHorizontal: space.xl,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  btnMd: { minHeight: 42, paddingHorizontal: space.lg, borderRadius: radius.md },
  btnText: { fontSize: 16, fontWeight: '700' },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: space.lg, ...shadow.card },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.feather,
  },
  chipActive: { backgroundColor: colors.ocean, borderColor: colors.ocean },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  label: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.feather,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xxl },
});

export function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
      <Text style={[font.body, { flexShrink: 1 }, bold && { fontWeight: '800', fontSize: 17 }]}>{label}</Text>
      <Text style={[font.body, bold && { fontWeight: '800', fontSize: 17, color: colors.ocean }]}>{value}</Text>
    </View>
  );
}
