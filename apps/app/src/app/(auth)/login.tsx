import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { afterAuth } from '@/lib/navigation';
import { useAuth } from '@/stores/auth';
import { Button, Container, Field } from '@/components/ui';
import { Pelican } from '@/components/Pelican';
import { colors, font, radius, space } from '@/theme';

const DEMO = [
  { label: '🍽️ Customer', email: 'customer@foodiac.app' },
  { label: '🛵 Rider', email: 'rider@foodiac.app' },
  { label: '👩‍🍳 Restaurant', email: 'partner@foodiac.app' },
];

export default function Login() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const signIn = useAuth((s) => s.signIn);

  const login = useMutation({
    mutationFn: (v: { email: string; password: string }) => api.login(v.email, v.password),
    onSuccess: async ({ token, user }) => {
      await signIn(token, user);
      afterAuth(user.role, next);
    },
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Container style={{ gap: space.lg, maxWidth: 440 }}>
          <View style={{ alignItems: 'center', gap: space.sm }}>
            <Pelican size={110} waving />
            <Text style={font.h1}>Welcome back</Text>
            <Text style={font.small}>Sign in to order, ride, or run your kitchen.</Text>
          </View>

          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="you@example.com"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            placeholder="••••••••"
            onSubmitEditing={() => login.mutate({ email, password })}
          />
          {login.error ? <Text style={styles.error}>{login.error.message}</Text> : null}
          <Button title="Sign in" loading={login.isPending} onPress={() => login.mutate({ email, password })} />

          <Text style={[font.small, { textAlign: 'center' }]}>
            New to Foodiac?{' '}
            <Link href={{ pathname: '/register', params: next ? { next } : {} }} replace style={styles.link}>
              Create an account
            </Link>
          </Text>

          <View style={styles.demo}>
            <Text style={styles.demoTitle}>Try a demo account (password: pelican123)</Text>
            <View style={styles.demoRow}>
              {DEMO.map((d) => (
                <Pressable
                  key={d.email}
                  style={styles.demoBtn}
                  onPress={() => login.mutate({ email: d.email, password: 'pelican123' })}
                >
                  <Text style={styles.demoText}>{d.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Container>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space.xl, paddingBottom: 48 },
  error: { color: colors.danger, textAlign: 'center' },
  link: { color: colors.beakDark, fontWeight: '700' },
  demo: { backgroundColor: colors.skySoft, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  demoTitle: { fontSize: 13, color: colors.ocean, fontWeight: '600', textAlign: 'center' },
  demoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' },
  demoBtn: { backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill },
  demoText: { fontSize: 13, fontWeight: '700', color: colors.ocean },
});
