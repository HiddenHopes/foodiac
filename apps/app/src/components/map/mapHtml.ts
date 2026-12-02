/**
 * A self-contained MapLibre GL page used by BOTH platforms:
 *  - native: rendered inside react-native-webview (works in Expo Go, no native map SDK, no API key)
 *  - web:    rendered inside an <iframe srcdoc>
 * Tiles: OpenFreeMap (free, unlimited, no key). Data © OpenStreetMap contributors.
 *
 * Protocol (host → map):  { type: 'state', markers, route, fit, center, zoom, interactive }
 * Protocol (map → host):  { type: 'ready' } | { type: 'moveend', lat, lng, user } | { type: 'error', message }
 */
import { colors } from '@/theme';

// v5 line: ships a UMD build (v6 is ESM-only), which works in every Android/iOS WebView.
export const MAPLIBRE_VERSION = '5.24.1';

export function buildMapHtml(opts: { styleUrl: string; center: { lat: number; lng: number }; zoom: number; instanceId: string }) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link href="https://cdn.jsdelivr.net/npm/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css" rel="stylesheet" />
<script src="https://cdn.jsdelivr.net/npm/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js"></script>
<style>
  html, body, #map { margin: 0; padding: 0; height: 100%; width: 100%; background: #EAF2F6; overflow: hidden; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; -webkit-tap-highlight-color: transparent; }
  .mk { display: flex; align-items: center; justify-content: center; border-radius: 999px; box-shadow: 0 4px 12px rgba(11,57,84,.25); }
  .mk-restaurant { width: 40px; height: 40px; background: #fff; border: 3px solid ${colors.beak}; font-size: 20px; }
  .mk-home { width: 40px; height: 40px; background: ${colors.ocean}; border: 3px solid #fff; font-size: 19px; }
  .mk-me { width: 16px; height: 16px; background: ${colors.sky}; border: 3px solid #fff; }
  .mk-rider-wrap { position: relative; width: 52px; height: 52px; display: flex; align-items: center; justify-content: center; }
  .mk-rider { position: relative; z-index: 2; width: 44px; height: 44px; background: ${colors.beak}; border: 3px solid #fff; font-size: 22px; }
  .mk-pulse { position: absolute; inset: 0; border-radius: 999px; background: ${colors.beak}; opacity: .35; animation: pulse 1.8s ease-out infinite; }
  .mk-arrow { position: absolute; z-index: 3; top: -6px; left: 50%; margin-left: -7px; width: 0; height: 0;
    border-left: 7px solid transparent; border-right: 7px solid transparent; border-bottom: 10px solid ${colors.ocean}; transform-origin: 7px 32px; }
  .mk-label { position: absolute; top: 46px; left: 50%; transform: translateX(-50%); white-space: nowrap; background: #fff; color: ${colors.ocean};
    font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; box-shadow: 0 2px 6px rgba(11,57,84,.2); }
  @keyframes pulse { 0% { transform: scale(.7); opacity: .45 } 100% { transform: scale(1.6); opacity: 0 } }
  .maplibregl-ctrl-attrib { font-size: 10px; }
</style>
</head>
<body>
<div id="map"></div>
<script>
(function () {
  var INSTANCE = ${JSON.stringify(opts.instanceId)};
  function send(msg) {
    try {
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
      else if (window.parent) { msg.__fmap = INSTANCE; window.parent.postMessage(msg, '*'); }
    } catch (e) {}
  }
  window.onerror = function (m) { send({ type: 'error', message: String(m) }); };
  if (!window.maplibregl) { send({ type: 'error', message: 'Map library failed to load (offline?)' }); return; }

  var map = new maplibregl.Map({
    container: 'map',
    style: ${JSON.stringify(opts.styleUrl)},
    center: [${opts.center.lng}, ${opts.center.lat}],
    zoom: ${opts.zoom},
    attributionControl: { compact: true },
    pitchWithRotate: false,
    dragRotate: false,
  });
  map.touchZoomRotate.disableRotation();

  var ready = false, pending = null, markers = {}, lastFitKey = null, lastCenterKey = null;

  function el(kind, emoji, label) {
    var d = document.createElement('div');
    if (kind === 'rider') {
      d.className = 'mk-rider-wrap';
      d.innerHTML = '<div class="mk-pulse"></div><div class="mk-arrow" style="display:none"></div><div class="mk mk-rider">' + (emoji || '🛵') + '</div>';
    } else {
      d.className = 'mk mk-' + kind;
      d.textContent = kind === 'me' ? '' : (emoji || (kind === 'home' ? '🏠' : '🍽️'));
    }
    if (label) { var l = document.createElement('div'); l.className = 'mk-label'; l.textContent = label; d.appendChild(l); d.style.position = 'relative'; }
    return d;
  }

  function animate(entry, to) {
    var from = entry.marker.getLngLat();
    var start = performance.now(), dur = 950;
    if (entry.raf) cancelAnimationFrame(entry.raf);
    function step(t) {
      var k = Math.min(1, (t - start) / dur);
      var e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      entry.marker.setLngLat([from.lng + (to[0] - from.lng) * e, from.lat + (to[1] - from.lat) * e]);
      if (k < 1) entry.raf = requestAnimationFrame(step);
    }
    entry.raf = requestAnimationFrame(step);
  }

  function setMarkers(list) {
    var seen = {};
    (list || []).forEach(function (m) {
      seen[m.id] = true;
      var pos = [m.lng, m.lat];
      var entry = markers[m.id];
      if (!entry || entry.kind !== m.kind) {
        if (entry) entry.marker.remove();
        var node = el(m.kind, m.emoji, m.label);
        entry = markers[m.id] = { kind: m.kind, node: node, marker: new maplibregl.Marker({ element: node, anchor: 'center' }).setLngLat(pos).addTo(map) };
      } else if (m.kind === 'rider') {
        animate(entry, pos);
      } else {
        entry.marker.setLngLat(pos);
      }
      if (m.kind === 'rider') {
        var arrow = entry.node.querySelector('.mk-arrow');
        if (typeof m.heading === 'number') { arrow.style.display = 'block'; arrow.style.transform = 'rotate(' + m.heading + 'deg)'; }
        else arrow.style.display = 'none';
      }
    });
    Object.keys(markers).forEach(function (id) {
      if (!seen[id]) { markers[id].marker.remove(); delete markers[id]; }
    });
  }

  function setRoute(coords) {
    var data = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords && coords.length > 1 ? coords : [] } };
    var src = map.getSource('route');
    if (src) { src.setData(data); return; }
    map.addSource('route', { type: 'geojson', data: data });
    map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 9 } });
    map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '${colors.sky}', 'line-width': 5 } });
  }

  function fit(points, padding) {
    if (!points || !points.length) return;
    if (points.length === 1) { map.easeTo({ center: [points[0].lng, points[0].lat], zoom: 15, duration: 600 }); return; }
    var b = new maplibregl.LngLatBounds();
    points.forEach(function (p) { b.extend([p.lng, p.lat]); });
    map.fitBounds(b, { padding: padding || 60, maxZoom: 16, duration: 700 });
  }

  function apply(s) {
    if (!ready) { pending = s; return; }
    if (s.interactive === false) { map.dragPan.disable(); map.scrollZoom.disable(); map.touchZoomRotate.disable(); map.doubleClickZoom.disable(); }
    else { map.dragPan.enable(); map.scrollZoom.enable(); map.touchZoomRotate.enable(); map.doubleClickZoom.enable(); map.touchZoomRotate.disableRotation(); }
    setMarkers(s.markers);
    setRoute(s.route);
    if (s.fit && s.fit.key !== lastFitKey) { lastFitKey = s.fit.key; fit(s.fit.points, s.fit.padding); }
    if (s.center && s.center.key !== lastCenterKey) {
      lastCenterKey = s.center.key;
      map.easeTo({ center: [s.center.lng, s.center.lat], zoom: s.center.zoom || map.getZoom(), duration: 600 });
    }
  }

  map.on('load', function () {
    ready = true;
    send({ type: 'ready' });
    if (pending) { var p = pending; pending = null; apply(p); }
  });
  map.on('moveend', function (e) {
    var c = map.getCenter();
    send({ type: 'moveend', lat: c.lat, lng: c.lng, user: !!e.originalEvent });
  });

  function handle(msg) { if (msg && msg.type === 'state') apply(msg); }
  window.__fmap = { handle: handle };
  window.addEventListener('message', function (ev) {
    var d = ev.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } }
    handle(d);
  });
  document.addEventListener('message', function (ev) { try { handle(JSON.parse(ev.data)); } catch (e) {} });
})();
</script>
</body>
</html>`;
}
