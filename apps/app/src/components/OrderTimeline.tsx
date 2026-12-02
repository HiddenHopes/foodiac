import { StyleSheet, Text, View } from 'react-native';
import type { Order, OrderStatus } from '@/lib/types';
import { clock, STATUS_META } from '@/lib/format';
import { colors } from '@/theme';

const STEPS: OrderStatus[] = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP', 'DELIVERED'];

export function OrderProgress({ status }: { status: OrderStatus }) {
  const step = STATUS_META[status].step;
  return (
    <View style={styles.bar}>
      {[1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={[styles.seg, { backgroundColor: step >= i ? colors.beak : colors.feather }]} />
      ))}
    </View>
  );
}

export function OrderTimeline({ order }: { order: Order }) {
  const at = new Map(order.events.map((e) => [e.status, e.at]));
  const steps = order.status === 'CANCELLED' ? [...STEPS.filter((s) => at.has(s)), 'CANCELLED' as const] : STEPS;
  const current = STATUS_META[order.status].step;
  return (
    <View style={{ gap: 0 }}>
      {steps.map((s, i) => {
        const done = at.has(s);
        const isCurrent = s === order.status;
        const meta = STATUS_META[s];
        return (
          <View key={s} style={styles.row}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.dot,
                  done && { backgroundColor: s === 'CANCELLED' ? colors.danger : colors.beak, borderColor: 'transparent' },
                  isCurrent && s !== 'DELIVERED' && s !== 'CANCELLED' && styles.dotCurrent,
                ]}
              />
              {i < steps.length - 1 && (
                <View style={[styles.line, { backgroundColor: meta.step < current && done ? colors.beak : colors.feather }]} />
              )}
            </View>
            <View style={styles.text}>
              <Text style={[styles.title, !done && { color: colors.textFaint }]}>
                {meta.emoji} {meta.label}
              </Text>
              {at.get(s) ? <Text style={styles.time}>{clock(at.get(s)!)}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 5, borderRadius: 3 },
  row: { flexDirection: 'row', gap: 12, minHeight: 40 },
  rail: { alignItems: 'center', width: 18 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.feather, backgroundColor: colors.white, marginTop: 3 },
  dotCurrent: { shadowColor: colors.beak, shadowOpacity: 0.6, shadowRadius: 6, elevation: 4 },
  line: { width: 2, flex: 1, marginVertical: 2 },
  text: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
  title: { fontSize: 14, fontWeight: '600', color: colors.text },
  time: { fontSize: 12, color: colors.textMuted },
});
