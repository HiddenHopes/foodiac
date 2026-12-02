import { ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { clock, money, STATUS_META } from '@/lib/format';
import type { Order, OrderStatus } from '@/lib/types';
import { RoleHeader } from '@/components/RoleHeader';
import { Badge, Button, Card, EmptyState } from '@/components/ui';
import { colors, font, radius, space } from '@/theme';

type PartnerAction = 'ACCEPTED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'CANCELLED';

const COLUMNS: { title: string; statuses: OrderStatus[] }[] = [
  { title: '🆕 New', statuses: ['PLACED'] },
  { title: '👩‍🍳 Kitchen', statuses: ['ACCEPTED', 'PREPARING'] },
  { title: '🛍️ Ready', statuses: ['READY_FOR_PICKUP'] },
  { title: '🛵 Out for delivery', statuses: ['PICKED_UP'] },
];

const NEXT: Partial<Record<OrderStatus, { to: PartnerAction; label: string }>> = {
  PLACED: { to: 'ACCEPTED', label: 'Accept' },
  ACCEPTED: { to: 'PREPARING', label: 'Start preparing' },
  PREPARING: { to: 'READY_FOR_PICKUP', label: 'Mark ready' },
};

export default function PartnerHome() {
  const qc = useQueryClient();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  const restaurants = useQuery({ queryKey: ['partner', 'restaurants'], queryFn: api.partnerRestaurants });
  const orders = useQuery({ queryKey: ['orders', 'partner'], queryFn: () => api.orders('active'), refetchInterval: 30_000 });

  const toggle = useMutation({
    mutationFn: (v: { id: string; isOpen: boolean }) => api.setOpen(v.id, v.isOpen),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['partner', 'restaurants'] }),
  });
  const advance = useMutation({
    mutationFn: (v: { id: string; to: PartnerAction }) => api.partnerStatus(v.id, v.to),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['orders'] }),
  });

  const list = orders.data?.orders ?? [];

  return (
    <View style={{ flex: 1 }}>
      <RoleHeader title="Kitchen board" subtitle="Foodiac Partner" />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 48 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
          {restaurants.data?.restaurants.map((r) => (
            <Card key={r.id} style={styles.restaurant}>
              <View style={[styles.thumb, { backgroundColor: r.coverColor }]}>
                <Text style={{ fontSize: 22 }}>{r.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{r.name}</Text>
                <Text style={[font.small, { color: r.isOpen ? colors.success : colors.danger }]}>
                  {r.isOpen ? 'Open for orders' : 'Closed'}
                </Text>
              </View>
              <Switch
                value={r.isOpen}
                onValueChange={(isOpen) => toggle.mutate({ id: r.id, isOpen })}
                trackColor={{ true: colors.success, false: colors.feather }}
                thumbColor={colors.white}
              />
            </Card>
          ))}
        </View>
        {advance.error ? <Text style={{ color: colors.danger }}>{advance.error.message}</Text> : null}

        {!orders.isLoading && list.length === 0 ? (
          <EmptyState title="No active orders" subtitle="New orders pop in here in real time 🔔" />
        ) : (
          <View style={[styles.board, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
            {COLUMNS.map((col) => {
              const items = list.filter((o) => col.statuses.includes(o.status));
              return (
                <View key={col.title} style={[styles.column, wide && { flex: 1 }]}>
                  <View style={styles.colHead}>
                    <Text style={font.h3}>{col.title}</Text>
                    <Badge text={String(items.length)} tone={items.length ? 'beak' : 'muted'} />
                  </View>
                  {items.map((o) => (
                    <TicketCard
                      key={o.id}
                      order={o}
                      busy={advance.isPending && advance.variables?.id === o.id}
                      onAction={(to) => advance.mutate({ id: o.id, to })}
                    />
                  ))}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function TicketCard({ order, busy, onAction }: { order: Order; busy: boolean; onAction: (to: PartnerAction) => void }) {
  const next = NEXT[order.status];
  return (
    <Card style={{ gap: space.sm, padding: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[font.body, { fontWeight: '800' }]}>#{order.code}</Text>
        <Text style={font.small}>{clock(order.createdAt)}</Text>
      </View>
      <Text style={font.small}>
        {order.restaurant.emoji} {order.restaurant.name} · {order.customer.name}
      </Text>
      {order.items.map((i) => (
        <Text key={i.id} style={font.body}>
          {i.quantity} × {i.name}
        </Text>
      ))}
      {order.note ? <Text style={[font.small, { color: colors.beakDark }]}>📝 {order.note}</Text> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[font.body, { fontWeight: '700' }]}>{money(order.total)}</Text>
        <Badge text={order.rider ? `Rider: ${order.rider.name.split(' ')[0]}` : STATUS_META[order.status].label} tone="sky" />
      </View>
      {next && (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {order.status === 'PLACED' && (
            <Button title="Reject" variant="danger" size="md" style={{ flex: 1 }} onPress={() => onAction('CANCELLED')} />
          )}
          <Button title={next.label} size="md" style={{ flex: 2 }} loading={busy} onPress={() => onAction(next.to)} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  restaurant: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexGrow: 1, minWidth: 280 },
  thumb: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  board: { gap: space.lg },
  column: { gap: space.sm, backgroundColor: colors.oceanSoft, borderRadius: radius.lg, padding: space.md, minHeight: 80 },
  colHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
