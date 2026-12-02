import { createElement, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { MAP_STYLE_URL } from '@/config';
import { colors } from '@/theme';
import { buildMapHtml } from './mapHtml';
import type { MapEvent, MapState, MapViewProps } from './types';

/** Web map: the same MapLibre page as native, hosted in a sandboxed iframe. */
export default function MapView(props: MapViewProps) {
  const { initialCenter, initialZoom = 14, interactive = true, style } = props;
  const instanceId = useId();
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onMoveEnd = useRef(props.onMoveEnd);
  useEffect(() => {
    onMoveEnd.current = props.onMoveEnd;
  });

  const html = useMemo(
    () => buildMapHtml({ styleUrl: MAP_STYLE_URL, center: initialCenter, zoom: initialZoom, instanceId }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [instanceId],
  );

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const msg = ev.data as MapEvent & { __fmap?: string };
      if (!msg || msg.__fmap !== instanceId) return;
      if (msg.type === 'ready') setReady(true);
      else if (msg.type === 'moveend') onMoveEnd.current?.({ lat: msg.lat, lng: msg.lng }, msg.user);
      else if (msg.type === 'error') setError(msg.message);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [instanceId]);

  const state: MapState = {
    type: 'state',
    markers: props.markers ?? [],
    route: props.route ?? null,
    fit: props.fit ?? null,
    center: props.center ?? null,
    interactive,
  };
  const stateJson = JSON.stringify(state);

  useEffect(() => {
    if (ready) frame.current?.contentWindow?.postMessage(JSON.parse(stateJson), '*');
  }, [ready, stateJson]);

  return (
    <View style={[styles.wrap, style]}>
      {createElement('iframe', {
        ref: frame,
        srcDoc: html,
        title: 'Map',
        sandbox: 'allow-scripts allow-same-origin',
        style: { border: 0, width: '100%', height: '100%', display: 'block' },
      })}
      {!ready && !error && (
        <View style={styles.overlay} pointerEvents="none">
          <ActivityIndicator color={colors.sky} />
        </View>
      )}
      {error && (
        <View style={styles.overlay}>
          <Text style={styles.err}>🗺️ Map unavailable — {error}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: '#EAF2F6' },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  err: { color: colors.textMuted, padding: 16, textAlign: 'center' },
});
