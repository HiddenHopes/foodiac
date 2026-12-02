import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView as RNWebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { MAP_STYLE_URL } from '@/config';
import { colors } from '@/theme';
import { buildMapHtml } from './mapHtml';
import type { MapEvent, MapState, MapViewProps } from './types';

// The generic typings declare WebView as a plain FunctionComponent; the platform
// implementations forward a ref exposing injectJavaScript.
type WebViewHandle = { injectJavaScript: (script: string) => void };
const WebView = RNWebView as unknown as React.ComponentType<WebViewProps & { ref?: React.Ref<WebViewHandle> }>;

/** Native map: MapLibre GL inside a WebView (works in Expo Go; free OpenFreeMap tiles). */
export default function MapView(props: MapViewProps) {
  const { initialCenter, initialZoom = 14, interactive = true, style } = props;
  const ref = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onMoveEnd = useRef(props.onMoveEnd);
  useEffect(() => {
    onMoveEnd.current = props.onMoveEnd;
  });

  // The HTML is built once; everything else is pushed as messages.
  const html = useMemo(
    () => buildMapHtml({ styleUrl: MAP_STYLE_URL, center: initialCenter, zoom: initialZoom, instanceId: 'native' }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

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
    if (!ready) return;
    ref.current?.injectJavaScript(`window.__fmap && window.__fmap.handle(${stateJson}); true;`);
  }, [ready, stateJson]);

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: MapEvent;
    try {
      msg = JSON.parse(e.nativeEvent.data) as MapEvent;
    } catch {
      return;
    }
    if (msg.type === 'ready') setReady(true);
    else if (msg.type === 'moveend') onMoveEnd.current?.({ lat: msg.lat, lng: msg.lng }, msg.user);
    else if (msg.type === 'error') setError(msg.message);
  };

  return (
    <View style={[styles.wrap, style]}>
      <WebView
        ref={ref}
        source={{ html, baseUrl: 'https://foodiac.local/' }}
        originWhitelist={['*']}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        style={styles.web}
      />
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
  web: { flex: 1, backgroundColor: 'transparent' },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  err: { color: colors.textMuted, padding: 16, textAlign: 'center' },
});
