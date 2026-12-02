import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { distance, minutes, money } from '@/lib/format';
import { cartSubtotal, PLATFORM_FEE, useCart } from '@/stores/cart';
import { useDeliveryLocation } from '@/stores/location';
import { useAuth } from '@/stores/auth';
import MapView from '@/components/map/MapView';
import { Button, Card, Container, Divider, Line } from '@/components/ui';
import { colors, font, radius, space } from '@/theme';

export default function Checkout() {
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const user = useAuth((s) => s.user);
  const { restaurant, lines, note, clear } = useCart();
  const address = useDeliveryLocation((s) => s.address);

  const route = useQuery({
    queryKey: ['route', restaurant?.lat, restaurant?.lng, address?.lat, address?.lng],
    queryFn: () => api.route(restaurant!, address!),
    enabled: !!restaurant && !!address,
    staleTime: 5 * 60_000,
  });

  const place = useMutation({
    mutationFn: () =>
      api.placeOrder({
        restaurantId: restaurant!.id,
        items: lines.map((l) => ({ menuItemId: l.item.id, quantity: l.quantity })),
        address: {
          line: [address!.detail, address!.line, address!.secondary].filter(Boolean).join(', '),
          lat: address!.lat,
          lng: address!.lng,
        },
        note: note || undefined,
      }),
    onSuccess: ({ order }) => {
      clear();
      qc.setQueryData(['order', order.id], { order });
      void qc.invalidateQueries({ queryKey: ['orders'] });
      router.dismissAll();
      router.push({ pathname: '/order/[id]', params: { id: order.id } });
    },
  });

  const markers = useMemo(
    () =>
      restaurant && address
        ? [
            { id: 'r', kind: 'restaurant' as const, lat: restaurant.lat, lng: restaurant.lng, emoji: restaurant.emoji },
            { id: 'h', kind: 'home' as const, lat: address.lat, lng: address.lng },
          ]
        : [],
    [restaurant, address],
  );

  if (!user) return <Redirect href={{ pathname: '/login', params: { next: '/checkout' } }} />;
  if (!restaurant || !lines.length) return <Redirect href="/cart" />;

  const subtotal = cartSubtotal(lines);
  const total = subtotal + restaurant.deliveryFee + PLATFORM_FEE;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 140 }}>
        <Container style={{ gap: space.lg }}>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {address ? (
              <MapView
                style={{ height: 180 }}
                initialCenter={address}
                initialZoom={13}
                interactive={false}
                markers={markers}
                route={route.data?.route.coordinates}
                fit={{ key: `${address.lat},${address.lng}`, points: markers, padding: 40 }}
              />
            ) : null}
            <Pressable style={styles.addressRow} onPress={() => router.push('/address')}>
              <Ionicons name="location" size={22} color={colors.beak} />
              <View style={{ flex: 1 }}>
                <Text style={font.h3} numberOfLines={1}>
                  {address?.line ?? 'Choose delivery location'}
                </Text>
                {address?.detail || address?.secondary ? (
                  <Text style={font.small} numberOfLines={1}>
                    {[address.detail, address.secondary].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}
                {route.data && (
                  <Text style={[font.small, { color: colors.sky, fontWeight: '600' }]}>
                    {distance(route.data.route.distanceMeters)} from {restaurant.name} · ~
                    {minutes(route.data.route.durationSeconds + restaurant.etaMin * 60)} total
                  </Text>
                )}
              </View>
              <Text style={styles.change}>Change</Text>
            </Pressable>
          </Card>

          <Card style={{ gap: space.sm }}>
            <Text style={font.h3}>Payment</Text>
            <View style={styles.pay}>
              <Text style={{ fontSize: 22 }}>💵</Text>
              <View style={{ flex: 1 }}>
                <Text style={[font.body, { fontWeight: '700' }]}>Cash on delivery</Text>
                <Text style={font.small}>Pay the rider when your food lands.</Text>
              </View>
              <Ionicons name="checkmark-circle" size={22} color={colors.success} />
            </View>
          </Card>

          <Card style={{ gap: space.sm }}>
            <Text style={font.h3}>
              {restaurant.emoji} {restaurant.name}
            </Text>
            {lines.map((l) => (
              <Line key={l.item.id} label={`${l.quantity} × ${l.item.name}`} value={money(l.quantity * l.item.price)} />
            ))}
            <Divider />
            <Line label="Subtotal" value={money(subtotal)} />
            <Line label="Delivery fee" value={money(restaurant.deliveryFee)} />
            <Line label="Platform fee" value={money(PLATFORM_FEE)} />
            <Divider />
            <Line label="Total" value={money(total)} bold />
          </Card>

          {place.error ? <Text style={styles.error}>{place.error.message}</Text> : null}
        </Container>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        <Container>
          <Button
            title="Place order"
            loading={place.isPending}
            disabled={!address}
            onPress={() => place.mutate()}
            right={<Text style={{ color: colors.white, fontWeight: '800' }}>{money(total)}</Text>}
          />
        </Container>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  change: { color: colors.beakDark, fontWeight: '700' },
  pay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1.5,
    borderColor: colors.success,
    backgroundColor: colors.successSoft,
    borderRadius: radius.md,
    padding: space.md,
  },
  error: { color: colors.danger, textAlign: 'center', fontWeight: '600' },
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
