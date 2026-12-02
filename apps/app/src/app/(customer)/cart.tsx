import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { money } from '@/lib/format';
import { cartSubtotal, PLATFORM_FEE, useCart } from '@/stores/cart';
import { useAuth } from '@/stores/auth';
import { Button, Card, Container, Divider, EmptyState, Line } from '@/components/ui';
import { colors, font, radius, space } from '@/theme';

export default function Cart() {
  const insets = useSafeAreaInsets();
  const { restaurant, lines, note, increment, decrement, setNote } = useCart();
  const user = useAuth((s) => s.user);

  if (!restaurant || !lines.length) {
    return (
      <EmptyState
        title="Your pouch is empty"
        subtitle="Even pelicans need something to carry. Add a few dishes!"
        action={<Button title="Browse restaurants" size="md" onPress={() => router.navigate('/')} />}
      />
    );
  }

  const subtotal = cartSubtotal(lines);
  const belowMin = subtotal < restaurant.minOrder;
  const total = subtotal + restaurant.deliveryFee + PLATFORM_FEE;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 140 }}>
        <Container style={{ gap: space.lg }}>
          <Pressable
            style={styles.restaurant}
            onPress={() => router.push({ pathname: '/restaurant/[id]', params: { id: restaurant.id } })}
          >
            <View style={[styles.thumb, { backgroundColor: restaurant.coverColor }]}>
              <Text style={{ fontSize: 26 }}>{restaurant.emoji}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={font.h3}>{restaurant.name}</Text>
              <Text style={font.small}>
                Delivery in {restaurant.etaMin}–{restaurant.etaMax} min
              </Text>
            </View>
            <Text style={styles.addMore}>+ Add more</Text>
          </Pressable>

          <Card style={{ gap: space.md }}>
            {lines.map((l) => (
              <View key={l.item.id} style={styles.line}>
                <Text style={{ fontSize: 24 }}>{l.item.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lineName}>{l.item.name}</Text>
                  <Text style={font.small}>{money(l.item.price)}</Text>
                </View>
                <View style={styles.stepper}>
                  <Pressable onPress={() => decrement(l.item.id)} hitSlop={8} accessibilityLabel="Decrease">
                    <Ionicons name={l.quantity === 1 ? 'trash-outline' : 'remove'} size={18} color={colors.beakDark} />
                  </Pressable>
                  <Text style={styles.qty}>{l.quantity}</Text>
                  <Pressable onPress={() => increment(l.item.id)} hitSlop={8} accessibilityLabel="Increase">
                    <Ionicons name="add" size={18} color={colors.beakDark} />
                  </Pressable>
                </View>
              </View>
            ))}
          </Card>

          <Card style={{ gap: space.sm }}>
            <Text style={font.h3}>Note for the restaurant</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="e.g. less spicy, no onions"
              placeholderTextColor={colors.textFaint}
              multiline
              maxLength={300}
              style={styles.note}
            />
          </Card>

          <Card style={{ gap: space.sm }}>
            <Line label="Subtotal" value={money(subtotal)} />
            <Line label="Delivery fee" value={money(restaurant.deliveryFee)} />
            <Line label="Platform fee" value={money(PLATFORM_FEE)} />
            <Divider />
            <Line label="Total" value={money(total)} bold />
          </Card>
          {belowMin && (
            <Text style={styles.warn}>
              Add {money(restaurant.minOrder - subtotal)} more to reach the minimum order of {money(restaurant.minOrder)}.
            </Text>
          )}
        </Container>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        <Container>
          <Button
            title={user ? 'Review & checkout' : 'Sign in to checkout'}
            disabled={belowMin}
            onPress={() =>
              user ? router.push('/checkout') : router.push({ pathname: '/login', params: { next: '/checkout' } })
            }
            right={<Text style={{ color: colors.white, fontWeight: '800' }}>{money(total)}</Text>}
          />
        </Container>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  restaurant: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  thumb: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  addMore: { color: colors.beakDark, fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  lineName: { fontSize: 15, fontWeight: '600', color: colors.text },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: colors.feather,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  qty: { fontWeight: '800', color: colors.ocean, minWidth: 16, textAlign: 'center' },
  note: {
    minHeight: 64,
    borderWidth: 1.5,
    borderColor: colors.feather,
    borderRadius: radius.md,
    padding: space.md,
    fontSize: 15,
    color: colors.text,
    textAlignVertical: 'top',
  },
  warn: { color: colors.danger, textAlign: 'center', fontWeight: '600' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: space.lg,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.feather,
  },
});
