import { useMemo } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { minutes, money, STATUS_META } from '@/lib/format';
import { remainingRoute } from '@/lib/geo';
import { useLiveOrder } from '@/hooks/useRealtime';
import MapView from '@/components/map/MapView';
import type { MapMarker } from '@/components/map/types';
import { OrderProgress, OrderTimeline } from '@/components/OrderTimeline';
import { Badge, Button, Card, Container, Divider, ErrorView, Line, Loading } from '@/components/ui';
import { Pelican } from '@/components/Pelican';
import { colors, font, radius, space } from '@/theme';

export default function TrackOrder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { height } = useWindowDimensions();
  const q = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.order(id),
    // sockets push updates; this is a safety net for missed events
    refetchInterval: 20_000,
  });
  const order = q.data?.order;
  const rider = useLiveOrder(id, order?.riderLocation);

  const route = useQuery({
    queryKey: ['route', order?.restaurant.lat, order?.restaurant.lng, order?.drop.lat, order?.drop.lng],
    queryFn: () => api.route(order!.restaurant, order!.drop),
    enabled: !!order,
    staleTime: Infinity,
  });

  const cancel = useMutation({
    mutationFn: () => api.cancelOrder(id),
    onSuccess: (data) => qc.setQueryData(['order', id], data),
  });

  const status = order?.status;
  const showRider = !!rider && !!status && ['ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP'].includes(status);

  const markers = useMemo<MapMarker[]>(() => {
    if (!order) return [];
    const m: MapMarker[] = [
      { id: 'restaurant', kind: 'restaurant', lat: order.restaurant.lat, lng: order.restaurant.lng, emoji: order.restaurant.emoji },
      { id: 'home', kind: 'home', lat: order.drop.lat, lng: order.drop.lng },
    ];
    if (showRider && rider) m.push({ id: 'rider', kind: 'rider', lat: rider.lat, lng: rider.lng, heading: rider.heading });
    return m;
  }, [order, rider, showRider]);

  const line = useMemo(() => {
    const coords = route.data?.route.coordinates;
    if (!coords) return null;
    if (status === 'PICKED_UP' && rider) return remainingRoute(coords, rider);
    if (status === 'DELIVERED' || status === 'CANCELLED') return null;
    return coords;
  }, [route.data, status, rider]);

  // Re-frame the camera only when the phase changes (the key), not on every GPS tick.
  const fit = useMemo(() => {
    if (!order) return null;
    const pts = [order.restaurant, order.drop];
    return { key: `${order.status}-${!!rider}`, points: rider ? [...pts, rider] : pts, padding: 70 };
  }, [order, rider]);

  if (q.isLoading) return <Loading />;
  if (q.error || !order) return <ErrorView error={q.error} onRetry={() => q.refetch()} />;

  const meta = STATUS_META[order.status];
  const eta =
    rider?.etaSeconds ??
    (order.status === 'PICKED_UP' && route.data ? route.data.route.durationSeconds : null);

  const headline =
    order.status === 'DELIVERED'
      ? 'Delivered — enjoy! 🎉'
      : order.status === 'CANCELLED'
        ? 'Order cancelled'
        : order.status === 'PICKED_UP'
          ? `Arriving in ${minutes(eta)}`
          : meta.label;

  return (
    <View style={{ flex: 1 }}>
      <MapView
        style={{ height: Math.max(280, height * 0.48) }}
        initialCenter={order.drop}
        initialZoom={13}
        markers={markers}
        route={line}
        fit={fit}
      />
      <ScrollView style={styles.sheet} contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }}>
        <Container style={{ gap: space.lg }}>
          <View style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={font.h2}>{headline}</Text>
              <Badge text={`#${order.code}`} tone="muted" />
            </View>
            <Text style={font.small}>{meta.customer}</Text>
            {order.status !== 'CANCELLED' && <OrderProgress status={order.status} />}
          </View>

          {order.status === 'DELIVERED' && (
            <View style={{ alignItems: 'center' }}>
              <Pelican size={120} waving />
            </View>
          )}

          {order.rider && order.status !== 'DELIVERED' && order.status !== 'CANCELLED' && (
            <Card style={styles.riderCard}>
              <View style={styles.avatar}>
                <Text style={{ fontSize: 26 }}>{order.rider.isBot ? '🐦' : '🛵'}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={font.h3}>{order.rider.name}</Text>
                <Text style={font.small}>
                  {order.status === 'PICKED_UP' ? 'Heading to you' : 'Heading to the restaurant'}
                  {rider?.at ? ' · live' : ''}
                </Text>
                {order.rider.isBot && <Badge text="Demo autopilot" tone="sky" />}
              </View>
              {order.rider.phone ? (
                <Pressable
                  style={styles.call}
                  onPress={() => void Linking.openURL(`tel:${order.rider!.phone}`)}
                  accessibilityLabel="Call rider"
                >
                  <Ionicons name="call" size={20} color={colors.white} />
                </Pressable>
              ) : null}
            </Card>
          )}

          <Card>
            <OrderTimeline order={order} />
          </Card>

          <Card style={{ gap: space.sm }}>
            <Text style={font.h3}>
              {order.restaurant.emoji} {order.restaurant.name}
            </Text>
            {order.items.map((i) => (
              <Line key={i.id} label={`${i.quantity} × ${i.name}`} value={money(i.price * i.quantity)} />
            ))}
            <Divider />
            <Line label="Delivery fee" value={money(order.deliveryFee)} />
            <Line label="Platform fee" value={money(order.platformFee)} />
            <Line label="Total (cash on delivery)" value={money(order.total)} bold />
            <Divider />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Ionicons name="location" size={18} color={colors.beak} />
              <Text style={[font.small, { flex: 1 }]}>{order.drop.line}</Text>
            </View>
            {order.note ? <Text style={font.small}>📝 {order.note}</Text> : null}
          </Card>

          {order.status === 'PLACED' && (
            <Button
              title="Cancel order"
              variant="danger"
              loading={cancel.isPending}
              onPress={() => {
                if (Platform.OS === 'web' && !window.confirm('Cancel this order?')) return;
                cancel.mutate();
              }}
            />
          )}
          {cancel.error ? <Text style={{ color: colors.danger, textAlign: 'center' }}>{cancel.error.message}</Text> : null}
          {(order.status === 'DELIVERED' || order.status === 'CANCELLED') && (
            <Button
              title="Order again"
              variant="secondary"
              onPress={() => router.push({ pathname: '/restaurant/[id]', params: { id: order.restaurant.id } })}
            />
          )}
        </Container>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    marginTop: -20,
    backgroundColor: colors.sand,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  riderCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.beakSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  call: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
