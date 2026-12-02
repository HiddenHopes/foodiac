import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { dateTime, isActive, money, STATUS_META } from '@/lib/format';
import { useAuth } from '@/stores/auth';
import { Badge, Button, Container, EmptyState, ErrorView, Loading } from '@/components/ui';
import { OrderProgress } from '@/components/OrderTimeline';
import { colors, font, radius, shadow, space } from '@/theme';

export default function Orders() {
  const insets = useSafeAreaInsets();
  const user = useAuth((s) => s.user);
  const orders = useQuery({ queryKey: ['orders', 'all'], queryFn: () => api.orders('all'), enabled: !!user });

  if (!user) {
    return (
      <EmptyState
        title="Sign in to see your orders"
        subtitle="Your order history and live tracking live here."
        action={<Button title="Sign in" size="md" onPress={() => router.push('/login')} />}
      />
    );
  }

  return (
    <View style={{ flex: 1, paddingTop: insets.top + space.md }}>
      <FlatList
        data={orders.data?.orders ?? []}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 40 }}
        ListHeaderComponent={
          <Container>
            <Text style={[font.h1, { marginBottom: space.sm }]}>Your orders</Text>
          </Container>
        }
        renderItem={({ item: o }) => (
          <Container>
            <Link href={{ pathname: '/order/[id]', params: { id: o.id } }} asChild>
              <Pressable style={styles.card}>
                <View style={styles.row}>
                  <View style={[styles.thumb, { backgroundColor: o.restaurant.coverColor }]}>
                    <Text style={{ fontSize: 26 }}>{o.restaurant.emoji}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.name}>{o.restaurant.name}</Text>
                    <Text style={font.small}>
                      {o.items.reduce((n, i) => n + i.quantity, 0)} items · {money(o.total)} · {dateTime(o.createdAt)}
                    </Text>
                  </View>
                  <Badge
                    text={STATUS_META[o.status].label}
                    tone={o.status === 'DELIVERED' ? 'success' : o.status === 'CANCELLED' ? 'danger' : 'sky'}
                  />
                </View>
                {isActive(o.status) && (
                  <View style={{ gap: 6, marginTop: space.md }}>
                    <OrderProgress status={o.status} />
                    <Text style={[font.small, { color: colors.sky, fontWeight: '700' }]}>Live · tap to track</Text>
                  </View>
                )}
              </Pressable>
            </Link>
          </Container>
        )}
        ListEmptyComponent={
          orders.isLoading ? (
            <Loading />
          ) : orders.error ? (
            <ErrorView error={orders.error} onRetry={() => orders.refetch()} />
          ) : (
            <EmptyState
              title="No orders yet"
              subtitle="Your pelican is waiting for its first pick-up."
              action={<Button title="Find food" size="md" onPress={() => router.navigate('/')} />}
            />
          )
        }
        refreshing={orders.isRefetching}
        onRefresh={() => orders.refetch()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: space.md, ...shadow.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  thumb: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
});
