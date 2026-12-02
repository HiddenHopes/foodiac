import { Alert, Platform, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import type { MenuItem, RestaurantDetail } from '@/lib/types';
import { cartCount, cartSubtotal, useCart, type CartRestaurant } from '@/stores/cart';
import { Badge, Container, ErrorView, Loading, tap } from '@/components/ui';
import { colors, font, MAX_WIDTH, radius, shadow, space } from '@/theme';

function confirm(title: string, message: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Start new pouch', style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export default function RestaurantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const q = useQuery({ queryKey: ['restaurant', id], queryFn: () => api.restaurant(id) });
  const cart = useCart();

  if (q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={() => q.refetch()} />;
  const r = q.data.restaurant;

  const cartRestaurant: CartRestaurant = {
    id: r.id,
    name: r.name,
    emoji: r.emoji,
    coverColor: r.coverColor,
    deliveryFee: r.deliveryFee,
    minOrder: r.minOrder,
    etaMin: r.etaMin,
    etaMax: r.etaMax,
    lat: r.lat,
    lng: r.lng,
  };

  const add = async (item: MenuItem) => {
    tap();
    const line = { id: item.id, name: item.name, price: item.price, emoji: item.emoji };
    if (!cart.add(cartRestaurant, line)) {
      const ok = await confirm(
        'Start a new pouch?',
        `Your cart has items from ${cart.restaurant?.name}. Adding this will clear it.`,
      );
      if (ok) cart.replaceWith(cartRestaurant, line);
    }
  };

  const qtyOf = (itemId: string) =>
    cart.restaurant?.id === r.id ? (cart.lines.find((l) => l.item.id === itemId)?.quantity ?? 0) : 0;
  const popular = r.categories.flatMap((c) => c.items).filter((i) => i.isPopular);
  const sections = [
    ...(popular.length ? [{ title: '🔥 Popular', data: popular }] : []),
    ...r.categories.map((c) => ({ title: c.name, data: c.items })),
  ];
  const inThisCart = cart.restaurant?.id === r.id ? cart.lines : [];

  return (
    <View style={{ flex: 1 }}>
      <SectionList
        sections={sections}
        keyExtractor={(item, i) => `${item.id}-${i}`}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 120 }}
        ListHeaderComponent={<Header r={r} top={insets.top} />}
        renderSectionHeader={({ section }) => (
          <Container style={{ paddingHorizontal: space.lg }}>
            <Text style={[font.h3, { marginTop: space.xl, marginBottom: space.sm }]}>{section.title}</Text>
          </Container>
        )}
        renderItem={({ item }) => (
          <Container style={{ paddingHorizontal: space.lg }}>
            <View style={styles.item}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={font.small} numberOfLines={2}>
                  {item.description}
                </Text>
                <Text style={styles.price}>{money(item.price)}</Text>
              </View>
              <View style={[styles.itemThumb, { backgroundColor: r.coverColor }]}>
                <Text style={{ fontSize: 38 }}>{item.emoji}</Text>
                {qtyOf(item.id) > 0 ? (
                  <View style={styles.stepper}>
                    <Pressable onPress={() => cart.decrement(item.id)} hitSlop={8} accessibilityLabel={`Remove one ${item.name}`}>
                      <Ionicons name="remove" size={18} color={colors.beakDark} />
                    </Pressable>
                    <Text style={styles.stepperQty}>{qtyOf(item.id)}</Text>
                    <Pressable onPress={() => void add(item)} hitSlop={8} accessibilityLabel={`Add one ${item.name}`}>
                      <Ionicons name="add" size={18} color={colors.beakDark} />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    style={[styles.addBtn, !r.isOpen && { opacity: 0.4 }]}
                    disabled={!r.isOpen}
                    onPress={() => void add(item)}
                    accessibilityLabel={`Add ${item.name}`}
                  >
                    <Ionicons name="add" size={22} color={colors.white} />
                  </Pressable>
                )}
              </View>
            </View>
          </Container>
        )}
      />

      {inThisCart.length > 0 && (
        <View style={[styles.cartBarWrap, { paddingBottom: insets.bottom + space.md }]}>
          <Pressable style={styles.cartBar} onPress={() => router.push('/cart')}>
            <View style={styles.cartCount}>
              <Text style={{ color: colors.beak, fontWeight: '800' }}>{cartCount(inThisCart)}</Text>
            </View>
            <Text style={[styles.cartBarText, { flex: 1 }]}>View your pouch</Text>
            <Text style={styles.cartBarText}>{money(cartSubtotal(inThisCart))}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function Header({ r, top }: { r: RestaurantDetail; top: number }) {
  return (
    <View>
      <View style={[styles.cover, { backgroundColor: r.coverColor, paddingTop: top }]}>
        <Text style={{ fontSize: 96 }}>{r.emoji}</Text>
        <Pressable
          style={[styles.back, { top: top + space.sm }]}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={22} color={colors.ocean} />
        </Pressable>
      </View>
      <Container style={{ paddingHorizontal: space.lg }}>
        <View style={styles.info}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.sm }}>
            <Text style={[font.h2, { flex: 1 }]}>{r.name}</Text>
            {!r.isOpen && <Badge text="Closed" tone="danger" />}
          </View>
          <Text style={font.small}>{r.description}</Text>
          <View style={styles.metaRow}>
            <Meta icon="star" color={colors.star} text={`${r.rating.toFixed(1)} (${r.ratingCount})`} />
            <Meta icon="time" color={colors.sky} text={`${r.etaMin}–${r.etaMax} min`} />
            <Meta icon="bicycle" color={colors.beak} text={money(r.deliveryFee)} />
          </View>
          <Text style={font.tiny}>
            Min. order {money(r.minOrder)} · {r.address}
          </Text>
        </View>
      </Container>
    </View>
  );
}

function Meta({ icon, color, text }: { icon: keyof typeof Ionicons.glyphMap; color: string; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={icon} size={15} color={color} />
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { height: 220, alignItems: 'center', justifyContent: 'center' },
  back: {
    position: 'absolute',
    left: space.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  info: {
    marginTop: -28,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: space.lg,
    gap: space.sm,
    ...shadow.card,
  },
  metaRow: { flexDirection: 'row', gap: space.lg, flexWrap: 'wrap' },
  item: {
    flexDirection: 'row',
    gap: space.md,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: space.md,
    marginBottom: space.sm,
  },
  itemName: { fontSize: 15, fontWeight: '700', color: colors.text },
  price: { fontSize: 15, fontWeight: '800', color: colors.ocean, marginTop: 2 },
  itemThumb: { width: 96, height: 96, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  addBtn: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.beak,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
  },
  stepper: {
    position: 'absolute',
    bottom: -8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    ...shadow.card,
  },
  stepperQty: { fontWeight: '800', color: colors.ocean, minWidth: 14, textAlign: 'center' },
  cartBarWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg, alignItems: 'center' },
  cartBar: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.beak,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    height: 56,
    ...shadow.float,
  },
  cartCount: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBarText: { color: colors.white, fontWeight: '800', fontSize: 16, flex: 0 },
});
