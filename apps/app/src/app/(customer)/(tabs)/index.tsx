import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Link, router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { isActive, STATUS_META } from '@/lib/format';
import { DEFAULT_LOCATION } from '@/config';
import { useAuth } from '@/stores/auth';
import { useCart, cartCount } from '@/stores/cart';
import { useDeliveryLocation } from '@/stores/location';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import { RestaurantCard } from '@/components/RestaurantCard';
import { Chip, Container, EmptyState, ErrorView, Loading } from '@/components/ui';
import { Pelican } from '@/components/Pelican';
import { colors, font, MAX_WIDTH, radius, shadow, space } from '@/theme';

const CUISINE_EMOJI: Record<string, string> = {
  Pizza: '🍕',
  Biryani: '🍛',
  Burgers: '🍔',
  Japanese: '🍣',
  'Street food': '🥟',
  Healthy: '🥗',
  Desserts: '🍰',
  Chinese: '🍜',
  Cafe: '☕',
  Indian: '🍗',
};

function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const columns = Math.min(width, MAX_WIDTH) >= 640 ? 2 : 1;
  const user = useAuth((s) => s.user);
  const lines = useCart((s) => s.lines);
  const { address, autoDetected, setAddress, markAutoDetected } = useDeliveryLocation();
  const { locate } = useCurrentLocation();
  const [search, setSearch] = useState('');
  const [cuisine, setCuisine] = useState<string | null>(null);
  const q = useDebounced(search.trim());

  // First launch: try GPS once, fall back to a sensible default.
  useEffect(() => {
    if (address || autoDetected) return;
    markAutoDetected();
    void (async () => {
      const pos = await locate();
      if (!pos) return setAddress(DEFAULT_LOCATION);
      const place = await api.reverse(pos.lat, pos.lng).then((r) => r.place).catch(() => null);
      setAddress({ line: place?.label ?? 'Current location', secondary: place?.secondary, ...pos });
    })();
  }, [address, autoDetected, locate, markAutoDetected, setAddress]);

  const here = address ?? DEFAULT_LOCATION;
  const cuisines = useQuery({ queryKey: ['cuisines'], queryFn: api.cuisines, staleTime: 10 * 60_000 });
  const restaurants = useQuery({
    queryKey: ['restaurants', q, cuisine, here.lat.toFixed(3), here.lng.toFixed(3)],
    queryFn: () => api.restaurants({ q: q || undefined, cuisine: cuisine ?? undefined, lat: here.lat, lng: here.lng }),
    placeholderData: (prev) => prev,
  });
  const activeOrders = useQuery({
    queryKey: ['orders', 'active'],
    queryFn: () => api.orders('active'),
    enabled: !!user,
    refetchInterval: 30_000,
  });
  const active = activeOrders.data?.orders.filter((o) => isActive(o.status)) ?? [];

  const header = useMemo(
    () => (
      <Container style={{ gap: space.lg, paddingBottom: space.md }}>
        <View style={styles.topRow}>
          <Pressable style={{ flex: 1 }} onPress={() => router.push('/address')}>
            <Text style={styles.deliverTo}>Deliver to</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="location" size={18} color={colors.beak} />
              <Text style={styles.address} numberOfLines={1}>
                {here.line}
              </Text>
              <Ionicons name="chevron-down" size={16} color={colors.ocean} />
            </View>
          </Pressable>
          <Link href="/cart" asChild>
            <Pressable style={styles.cartBtn} accessibilityLabel="Open cart">
              <Ionicons name="bag-handle" size={22} color={colors.ocean} />
              {cartCount(lines) > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{cartCount(lines)}</Text>
                </View>
              )}
            </Pressable>
          </Link>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search restaurants or dishes"
            placeholderTextColor={colors.textFaint}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={10}>
              <Ionicons name="close-circle" size={18} color={colors.textFaint} />
            </Pressable>
          ) : null}
        </View>

        {active.map((o) => (
          <Link key={o.id} href={{ pathname: '/order/[id]', params: { id: o.id } }} asChild>
            <Pressable style={styles.activeOrder}>
              <Text style={{ fontSize: 28 }}>{STATUS_META[o.status].emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.activeTitle}>{STATUS_META[o.status].label} · {o.restaurant.name}</Text>
                <Text style={styles.activeSub}>Tap to track live on the map</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.white} />
            </Pressable>
          </Link>
        ))}

        {!q && !cuisine && (
          <View style={styles.hero}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.heroTitle}>Hi {user?.name.split(' ')[0] ?? 'there'}, hungry?</Text>
              <Text style={styles.heroSub}>Our pelicans scoop up your food and fly it over — track every flap live.</Text>
            </View>
            <Pelican size={92} />
          </View>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          <Chip label="All" active={!cuisine} onPress={() => setCuisine(null)} />
          {cuisines.data?.cuisines.map((c) => (
            <Chip
              key={c.name}
              emoji={CUISINE_EMOJI[c.name]}
              label={c.name}
              active={cuisine === c.name}
              onPress={() => setCuisine(cuisine === c.name ? null : c.name)}
            />
          ))}
        </ScrollView>

        <Text style={font.h2}>{q ? `Results for “${q}”` : cuisine ? cuisine : 'Restaurants near you'}</Text>
      </Container>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [here.line, lines, search, active.length, activeOrders.data, q, cuisine, cuisines.data, user?.name],
  );

  return (
    <View style={{ flex: 1, paddingTop: insets.top + space.sm }}>
      <FlatList
        key={columns}
        data={restaurants.data?.restaurants ?? []}
        numColumns={columns}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 32, gap: space.lg }}
        columnWrapperStyle={columns > 1 ? { gap: space.lg, maxWidth: MAX_WIDTH, width: '100%', alignSelf: 'center' } : undefined}
        renderItem={({ item }) => (
          <View style={columns > 1 ? { flex: 1 } : { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
            <RestaurantCard r={item} />
          </View>
        )}
        ListEmptyComponent={
          restaurants.isLoading ? (
            <Loading />
          ) : restaurants.error ? (
            <ErrorView error={restaurants.error} onRetry={() => restaurants.refetch()} />
          ) : (
            <EmptyState title="Nothing in our pouch for that" subtitle="Try another dish or cuisine." />
          )
        }
        refreshing={restaurants.isRefetching}
        onRefresh={() => restaurants.refetch()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  deliverTo: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  address: { fontSize: 16, fontWeight: '800', color: colors.ocean, flexShrink: 1 },
  cartBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  cartBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.beak,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    height: 48,
    ...shadow.card,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text, height: '100%' },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.ocean,
    borderRadius: radius.xl,
    padding: space.lg,
    gap: space.md,
    overflow: 'hidden',
  },
  heroTitle: { color: colors.white, fontSize: 20, fontWeight: '800' },
  heroSub: { color: '#CFE3EE', fontSize: 13, lineHeight: 18 },
  activeOrder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.sky,
    borderRadius: radius.lg,
    padding: space.md,
  },
  activeTitle: { color: colors.white, fontWeight: '800', fontSize: 15 },
  activeSub: { color: '#E6F7FC', fontSize: 12 },
});
