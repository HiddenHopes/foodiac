import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import type { RestaurantSummary } from '@/lib/types';
import { distance, money } from '@/lib/format';
import { colors, radius, shadow, space } from '@/theme';

export function RestaurantCard({ r }: { r: RestaurantSummary }) {
  return (
    <Link href={{ pathname: '/restaurant/[id]', params: { id: r.id } }} asChild>
      <Pressable style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }, !r.isOpen && { opacity: 0.6 }]}>
        <View style={[styles.cover, { backgroundColor: r.coverColor }]}>
          <Text style={styles.coverEmoji}>{r.emoji}</Text>
          <View style={styles.eta}>
            <Text style={styles.etaText}>
              {r.etaMin}–{r.etaMax} min
            </Text>
          </View>
          {!r.isOpen && (
            <View style={styles.closed}>
              <Text style={styles.closedText}>Closed now</Text>
            </View>
          )}
        </View>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={styles.name} numberOfLines={1}>
              {r.name}
            </Text>
            <View style={styles.rating}>
              <Ionicons name="star" size={13} color={colors.star} />
              <Text style={styles.ratingText}>{r.rating.toFixed(1)}</Text>
              <Text style={styles.muted}>({r.ratingCount > 999 ? `${(r.ratingCount / 1000).toFixed(1)}k` : r.ratingCount})</Text>
            </View>
          </View>
          <Text style={styles.muted} numberOfLines={1}>
            {'৳'.repeat(r.priceLevel)} · {r.cuisine}
            {r.distanceMeters != null ? ` · ${distance(r.distanceMeters)}` : ''}
          </Text>
          <View style={styles.feeRow}>
            <Ionicons name="bicycle" size={14} color={colors.beakDark} />
            <Text style={styles.fee}>{money(r.deliveryFee)} delivery</Text>
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  cover: { height: 130, alignItems: 'center', justifyContent: 'center' },
  coverEmoji: { fontSize: 64 },
  eta: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  etaText: { fontSize: 12, fontWeight: '700', color: colors.ocean },
  closed: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(11,57,84,0.45)', alignItems: 'center', justifyContent: 'center' },
  closedText: { color: colors.white, fontWeight: '800', fontSize: 16 },
  body: { padding: space.md, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text, flexShrink: 1 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingText: { fontSize: 13, fontWeight: '700', color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted },
  feeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  fee: { fontSize: 13, color: colors.beakDark, fontWeight: '600' },
});
