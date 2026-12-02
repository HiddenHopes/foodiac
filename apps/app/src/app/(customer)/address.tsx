import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import type { LatLng, Place } from '@/lib/types';
import { DEFAULT_LOCATION } from '@/config';
import { useDeliveryLocation } from '@/stores/location';
import { useCurrentLocation } from '@/hooks/useCurrentLocation';
import MapView from '@/components/map/MapView';
import { Button, Container, Field } from '@/components/ui';
import { colors, font, radius, shadow, space } from '@/theme';

/** Pick a delivery spot: search (Photon), use GPS, or drag the map under the pin (Nominatim reverse). */
export default function AddressPicker() {
  const insets = useSafeAreaInsets();
  const { address, setAddress } = useDeliveryLocation();
  const start = address ?? DEFAULT_LOCATION;
  const [center, setCenter] = useState<LatLng>(start);
  const [camera, setCamera] = useState<{ key: string; lat: number; lng: number; zoom?: number } | null>(null);
  const [label, setLabel] = useState<{ line: string; secondary?: string }>({
    line: start.line,
    secondary: address?.secondary,
  });
  const [detail, setDetail] = useState(address?.detail ?? '');
  const [query, setQuery] = useState('');
  const [resolving, setResolving] = useState(false);
  const { locate, loading: locating, error: gpsError } = useCurrentLocation();
  const reverseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 400);
    return () => clearTimeout(t);
  }, [query]);
  const search = useQuery({
    queryKey: ['places', debounced, center.lat.toFixed(2), center.lng.toFixed(2)],
    queryFn: () => api.searchPlaces(debounced, center),
    enabled: debounced.length >= 3,
    staleTime: 60 * 60_000,
  });

  // bump the key so flying to the same spot twice still moves the camera
  const flyTo = (p: LatLng, zoom = 16) => setCamera((prev) => ({ key: String(Number(prev?.key ?? 0) + 1), ...p, zoom }));

  const onMoveEnd = (c: LatLng, byUser: boolean) => {
    setCenter(c);
    if (!byUser) return;
    if (reverseTimer.current) clearTimeout(reverseTimer.current);
    setResolving(true);
    reverseTimer.current = setTimeout(async () => {
      try {
        const { place } = await api.reverse(c.lat, c.lng);
        setLabel({ line: place.label, secondary: place.secondary });
      } catch {
        setLabel({ line: 'Pinned location', secondary: `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}` });
      } finally {
        setResolving(false);
      }
    }, 500);
  };

  const pick = (p: Place) => {
    setQuery('');
    setDebounced('');
    setLabel({ line: p.label, secondary: p.secondary });
    setCenter(p);
    flyTo(p);
  };

  const goToGps = async () => {
    const p = await locate();
    if (!p) return;
    setCenter(p);
    flyTo(p, 17);
    onMoveEnd(p, true);
  };

  const confirm = () => {
    setAddress({
      line: label.line,
      secondary: label.secondary,
      detail: detail.trim() || undefined,
      lat: center.lat,
      lng: center.lng,
    });
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <MapView style={StyleSheet.absoluteFill} initialCenter={start} initialZoom={16} center={camera} onMoveEnd={onMoveEnd} />
        {/* Fixed center pin — the map moves underneath it */}
        <View style={styles.pinWrap} pointerEvents="none">
          <View style={styles.pinBubble}>
            <Text style={styles.pinText}>{resolving ? 'Finding address…' : 'Deliver here'}</Text>
          </View>
          <Ionicons name="location" size={44} color={colors.beak} style={{ marginTop: -2 }} />
        </View>

        <View style={styles.searchWrap}>
          <Container>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search street, area or landmark"
                placeholderTextColor={colors.textFaint}
                style={styles.searchInput}
              />
              {search.isFetching && <ActivityIndicator size="small" color={colors.sky} />}
            </View>
            {debounced.length >= 3 && search.data && (
              <FlatList
                style={styles.results}
                keyboardShouldPersistTaps="handled"
                data={search.data.places}
                keyExtractor={(p, i) => `${p.id}-${i}`}
                ListEmptyComponent={<Text style={[font.small, { padding: space.md }]}>No places found</Text>}
                renderItem={({ item }) => (
                  <Pressable style={styles.result} onPress={() => pick(item)}>
                    <Ionicons name="location-outline" size={18} color={colors.sky} />
                    <View style={{ flex: 1 }}>
                      <Text style={[font.body, { fontWeight: '600' }]} numberOfLines={1}>
                        {item.label}
                      </Text>
                      <Text style={font.small} numberOfLines={1}>
                        {item.secondary}
                      </Text>
                    </View>
                  </Pressable>
                )}
              />
            )}
          </Container>
        </View>

        <Pressable style={styles.gps} onPress={() => void goToGps()} accessibilityLabel="Use my current location">
          {locating ? <ActivityIndicator color={colors.sky} /> : <Ionicons name="locate" size={22} color={colors.sky} />}
        </Pressable>
      </View>

      <View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}>
        <Container style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
            <Ionicons name="location" size={22} color={colors.beak} />
            <View style={{ flex: 1 }}>
              <Text style={font.h3} numberOfLines={1}>
                {label.line}
              </Text>
              {label.secondary ? (
                <Text style={font.small} numberOfLines={1}>
                  {label.secondary}
                </Text>
              ) : null}
            </View>
          </View>
          {gpsError ? <Text style={{ color: colors.danger, fontSize: 12 }}>{gpsError}</Text> : null}
          <Field label="House / flat / floor (optional)" value={detail} onChangeText={setDetail} placeholder="e.g. House 12, Flat 4B" />
          <Button title="Confirm location" onPress={confirm} disabled={resolving} />
        </Container>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pinWrap: { position: 'absolute', left: 0, right: 0, top: '50%', marginTop: -78, alignItems: 'center' },
  pinBubble: { backgroundColor: colors.ocean, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill },
  pinText: { color: colors.white, fontWeight: '700', fontSize: 12 },
  searchWrap: { position: 'absolute', top: space.md, left: space.lg, right: space.lg },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    height: 48,
    ...shadow.float,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text, height: '100%' },
  results: { marginTop: space.sm, backgroundColor: colors.white, borderRadius: radius.lg, maxHeight: 280, ...shadow.float },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderBottomWidth: 1, borderBottomColor: colors.feather },
  gps: {
    position: 'absolute',
    right: space.lg,
    bottom: space.lg,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.float,
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.lg,
    marginTop: -space.lg,
    ...shadow.float,
  },
});
