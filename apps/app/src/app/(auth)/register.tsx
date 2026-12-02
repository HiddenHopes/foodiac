import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { afterAuth } from '@/lib/navigation';
import { useAuth } from '@/stores/auth';
import { Button, Chip, Container, Field } from '@/components/ui';
import { Pelican } from '@/components/Pelican';
import { colors, font, space } from '@/theme';

export default function Register() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [role, setRole] = useState<'CUSTOMER' | 'RIDER'>('CUSTOMER');
  const signIn = useAuth((s) => s.signIn);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const register = useMutation({
    mutationFn: () => api.register({ ...form, phone: form.phone || undefined, role }),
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
            <Pelican size={96} />
            <Text style={font.h1}>Join the flock</Text>
          </View>

          <View style={{ flexDirection: 'row', gap: space.sm, justifyContent: 'center' }}>
            <Chip emoji="🍽️" label="I want food" active={role === 'CUSTOMER'} onPress={() => setRole('CUSTOMER')} />
            <Chip emoji="🛵" label="I want to ride" active={role === 'RIDER'} onPress={() => setRole('RIDER')} />
          </View>

          <Field label="Full name" value={form.name} onChangeText={set('name')} autoComplete="name" placeholder="Your name" />
          <Field
            label="Email"
            value={form.email}
            onChangeText={set('email')}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="you@example.com"
          />
          <Field label="Phone (optional)" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="+8801…" />
          <Field label="Password" value={form.password} onChangeText={set('password')} secureTextEntry placeholder="At least 8 characters" />
          {register.error ? <Text style={styles.error}>{register.error.message}</Text> : null}
          <Button title="Create account" loading={register.isPending} onPress={() => register.mutate()} />
          <Text style={[font.small, { textAlign: 'center' }]}>
            Already have an account?{' '}
            <Link href={{ pathname: '/login', params: next ? { next } : {} }} replace style={styles.link}>
              Sign in
            </Link>
          </Text>
        </Container>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: space.xl, paddingBottom: 48 },
  error: { color: colors.danger, textAlign: 'center' },
  link: { color: colors.beakDark, fontWeight: '700' },
});
