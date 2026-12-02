import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { distance, money, STATUS_META } from '@/lib/format';
import { haversine } from '@/lib/geo';
import type { Order } from '@/lib/types';
import { useAuth } from '@/stores/auth';
import { useRiderState } from '@/hooks/useRiderTracking';
import { RoleHeader } from '@/components/RoleHeader';
import { Badge, Button, Card, Container, EmptyState } from '@/components/ui';
import { colors, font, radius, space } from '@/theme';

export default function RiderHome() {
  const qc = useQueryClient();
  const user = useAuth((s) => s.user);
  const { online, setOnline, fix, error } = useRiderState();

  const active = useQuery({ queryKey: ['orders', 'rider-active'], queryFn: () => api.orders('active') });
  const available = useQuery({
    queryKey: ['rider', 'available'],
    queryFn: api.availableJobs,
    enabled: online,
    refetchInterval: online ? 15_000 : false,
  });
  const claim = useMutation({
    mutationFn: (id: string) => api.claimJob(id),
    onSuccess: ({ order }) => {
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: ['rider', 'available'] });
      router.push({ pathname: '/rider/delivery/[id]', params: { id: order.id } });
    },
  });

  const mine = active.data?.orders ?? [];

  return (
    <View style={{ flex: 1 }}>
      <RoleHeader title={`Hi ${user?.name.split(' ')[0] ?? 'rider'} 🛵`} subtitle="Foodiac Rider" />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }}>
        <Container style={{ gap: space.lg }}>
          <Card style={[styles.online, online && { backgroundColor: colors.successSoft }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={font.h3}>{online ? 'You are online' : 'You are offline'}</Text>
              <Text style={font.small}>
                {online
                  ? fix
                    ? `Sharing live location · ${fix.lat.toFixed(4)}, ${fix.lng.toFixed(4)}`
                    : 'Getting GPS fix…'
                  : 'Go online to receive delivery jobs and share your location.'}
              </Text>
              {error ? <Text style={{ color: colors.danger, fontSize: 12 }}>{error}</Text> : null}
            </View>
            <Switch
              value={online}
              onValueChange={setOnline}
              trackColor={{ true: colors.success, false: colors.feather }}
              thumbColor={colors.white}
            />
          </Card>

          {mine.length > 0 && (
            <View style={{ gap: space.sm }}>
              <Text style={font.h2}>Your deliveries</Text>
              {mine.map((o) => (
                <Pressable key={o.id} onPress={() => router.push({ pathname: '/rider/delivery/[id]', params: { id: o.id } })}>
                  <JobCard order={o} here={fix} cta="Open" />
                </Pressable>
              ))}
            </View>
          )}

          <View style={{ gap: space.sm }}>
            <Text style={font.h2}>Available jobs</Text>
            {!online ? (
              <EmptyState title="You're offline" subtitle="Flip the switch to start receiving jobs." />
            ) : available.data?.orders.length ? (
              available.data.orders.map((o) => (
                <JobCard
                  key={o.id}
                  order={o}
                  here={fix}
                  action={
                    <Button
                      title="Accept job"
                      size="md"
                      loading={claim.isPending && claim.variables === o.id}
                      onPress={() => claim.mutate(o.id)}
                    />
                  }
                />
              ))
            ) : (
              <EmptyState title="No jobs right now" subtitle="New orders appear here instantly. Grab a chai ☕" />
            )}
            {claim.error ? <Text style={{ color: colors.danger }}>{claim.error.message}</Text> : null}
          </View>
        </Container>
      </ScrollView>
    </View>
  );
}

function JobCard({
  order,
  here,
  action,
  cta,
}: {
  order: Order;
  here: { lat: number; lng: number } | null;
  action?: React.ReactNode;
  cta?: string;
}) {
  const toRestaurant = here ? haversine(here, order.restaurant) : null;
  const trip = haversine(order.restaurant, order.drop);
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={[styles.thumb, { backgroundColor: order.restaurant.coverColor }]}>
          <Text style={{ fontSize: 24 }}>{order.restaurant.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={font.h3}>{order.restaurant.name}</Text>
          <Text style={font.small}>
            {toRestaurant != null ? `${distance(toRestaurant)} away · ` : ''}trip {distance(trip)}
          </Text>
        </View>
        <Badge text={STATUS_META[order.status].label} tone="sky" />
      </View>
      <View style={styles.leg}>
        <Ionicons name="restaurant" size={16} color={colors.beak} />
        <Text style={[font.small, { flex: 1 }]} numberOfLines={1}>
          {order.restaurant.address}
        </Text>
      </View>
      <View style={styles.leg}>
        <Ionicons name="home" size={16} color={colors.ocean} />
        <Text style={[font.small, { flex: 1 }]} numberOfLines={1}>
          {order.drop.line}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={[font.body, { fontWeight: '800' }]}>Collect {money(order.total)}</Text>
        {action ?? (cta ? <Text style={{ color: colors.beakDark, fontWeight: '700' }}>{cta} →</Text> : null)}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  online: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  thumb: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  leg: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
