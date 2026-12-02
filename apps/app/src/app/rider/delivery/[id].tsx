import { useMemo } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { distance, minutes, money, STATUS_META } from '@/lib/format';
import { remainingRoute } from '@/lib/geo';
import { useRiderState } from '@/hooks/useRiderTracking';
import MapView from '@/components/map/MapView';
import type { MapMarker } from '@/components/map/types';
import { Badge, Button, Card, Container, ErrorView, Line, Loading } from '@/components/ui';
import { colors, font, space } from '@/theme';

/** Open turn-by-turn in the phone's own maps app (free; no SDK needed). */
function navigateTo(p: { lat: number; lng: number }) {
  const url =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?daddr=${p.lat},${p.lng}`
      : Platform.OS === 'android'
        ? `google.navigation:q=${p.lat},${p.lng}`
        : `https://www.openstreetmap.org/directions?route=%3B${p.lat}%2C${p.lng}`;
  void Linking.openURL(url).catch(() =>
    Linking.openURL(`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=17/${p.lat}/${p.lng}`),
  );
}

export default function Delivery() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { height } = useWindowDimensions();
  const { fix, online, setOnline } = useRiderState();
  const q = useQuery({ queryKey: ['order', id], queryFn: () => api.order(id) });
  const order = q.data?.order;

  const pickedUp = order?.status === 'PICKED_UP';
  const target = order ? (pickedUp ? order.drop : order.restaurant) : null;
  const from = fix ?? order?.restaurant ?? null;
  const route = useQuery({
    // round origin so we refetch roughly every ~100 m, not on every GPS tick
    queryKey: ['route', from?.lat.toFixed(3), from?.lng.toFixed(3), target?.lat, target?.lng],
    queryFn: () => api.route(from!, target!),
    enabled: !!from && !!target && order?.status !== 'DELIVERED',
    placeholderData: (prev) => prev,
  });

  const action = useMutation({
    mutationFn: (status: 'PICKED_UP' | 'DELIVERED') => api.riderStatus(id, status),
    onSuccess: (data) => {
      qc.setQueryData(['order', id], data);
      void qc.invalidateQueries({ queryKey: ['orders'] });
      if (data.order.status === 'DELIVERED') router.replace('/rider');
    },
  });

  const markers = useMemo<MapMarker[]>(() => {
    if (!order) return [];
    const m: MapMarker[] = [
      { id: 'restaurant', kind: 'restaurant', lat: order.restaurant.lat, lng: order.restaurant.lng, emoji: order.restaurant.emoji },
      { id: 'home', kind: 'home', lat: order.drop.lat, lng: order.drop.lng },
    ];
    if (fix) m.push({ id: 'me', kind: 'rider', lat: fix.lat, lng: fix.lng, heading: fix.heading });
    return m;
  }, [order, fix]);

  const line = useMemo(() => {
    const coords = route.data?.route.coordinates;
    if (!coords) return null;
    return fix ? remainingRoute(coords, fix) : coords;
  }, [route.data, fix]);

  if (q.isLoading) return <Loading />;
  if (q.error || !order) return <ErrorView error={q.error} onRetry={() => q.refetch()} />;

  return (
    <View style={{ flex: 1 }}>
      <MapView
        style={{ height: Math.max(260, height * 0.45) }}
        initialCenter={order.restaurant}
        initialZoom={14}
        markers={markers}
        route={line}
        fit={{ key: `${order.status}-${!!fix}`, points: fix ? [fix, target!] : [order.restaurant, order.drop], padding: 70 }}
      />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }}>
        <Container style={{ gap: space.lg }}>
          {!online && (
            <Card style={{ backgroundColor: colors.dangerSoft, gap: space.sm }}>
              <Text style={[font.h3, { color: colors.danger }]}>{"You're offline"}</Text>
              <Text style={font.small}>{"The customer can't see you moving until you go online."}</Text>
              <Button title="Go online" size="md" onPress={() => setOnline(true)} />
            </Card>
          )}

          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={font.h2}>{pickedUp ? 'Deliver to customer' : 'Pick up the order'}</Text>
              <Badge text={STATUS_META[order.status].label} tone="sky" />
            </View>
            {route.data && (
              <Text style={[font.small, { color: colors.sky, fontWeight: '700' }]}>
                {distance(route.data.route.distanceMeters)} · ~{minutes(route.data.route.durationSeconds)}
              </Text>
            )}
          </View>

          <Card style={{ gap: space.md }}>
            <View style={styles.stop}>
              <Ionicons name="restaurant" size={20} color={colors.beak} />
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{order.restaurant.name}</Text>
                <Text style={font.small}>{order.restaurant.address}</Text>
              </View>
            </View>
            <View style={styles.stop}>
              <Ionicons name="home" size={20} color={colors.ocean} />
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{order.customer.name}</Text>
                <Text style={font.small}>{order.drop.line}</Text>
                {order.note ? <Text style={font.small}>📝 {order.note}</Text> : null}
              </View>
              {order.customer.phone ? (
                <Button
                  title="Call"
                  size="md"
                  variant="secondary"
                  icon={<Ionicons name="call" size={16} color={colors.ocean} />}
                  onPress={() => void Linking.openURL(`tel:${order.customer.phone}`)}
                />
              ) : null}
            </View>
            <Button
              title={`Navigate to ${pickedUp ? 'customer' : 'restaurant'}`}
              variant="secondary"
              size="md"
              icon={<Ionicons name="navigate" size={16} color={colors.ocean} />}
              onPress={() => navigateTo(target!)}
            />
          </Card>

          <Card style={{ gap: space.sm }}>
            {order.items.map((i) => (
              <Line key={i.id} label={`${i.quantity} × ${i.emoji} ${i.name}`} value="" />
            ))}
            <Line label="Collect cash" value={money(order.total)} bold />
          </Card>

          {action.error ? <Text style={{ color: colors.danger, textAlign: 'center' }}>{action.error.message}</Text> : null}
          {order.status === 'READY_FOR_PICKUP' && (
            <Button title="Picked up — start delivery" loading={action.isPending} onPress={() => action.mutate('PICKED_UP')} />
          )}
          {(order.status === 'ACCEPTED' || order.status === 'PREPARING') && (
            <Button title="Waiting for the kitchen…" disabled onPress={() => undefined} />
          )}
          {pickedUp && (
            <Button title="Delivered & cash collected" loading={action.isPending} onPress={() => action.mutate('DELIVERED')} />
          )}
        </Container>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  stop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
