// MapScreen.js - Jarvis detallı 3D xəritə (2GIS tərzi, offline paketli)
// Kitabxana: @maplibre/maplibre-react-native ^10 (Expo SDK 52)
// App.js:  <MapScreen visible={showMap} onClose={() => setShowMap(false)} />
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  PermissionsAndroid,
  Platform,
  BackHandler,
} from 'react-native';
import * as MLmod from '@maplibre/maplibre-react-native';

const ML = MLmod.default || MLmod;
const {
  MapView,
  Camera,
  UserLocation,
  VectorSource,
  FillExtrusionLayer,
  SymbolLayer,
  CircleLayer,
  Light,
} = ML;
const offline = ML.offlineManager || ML.OfflineManager;

// ---------- Stillər (OpenFreeMap, açarsız) ----------
const BASE = 'https://tiles.openfreemap.org/styles/';
const TILEJSON = 'https://tiles.openfreemap.org/planet';
const STYLES = [
  { key: 'dark', name: 'Qaranlıq', url: BASE + 'dark', overlay: true },
  { key: 'fiord', name: 'Gecə mavisi', url: BASE + 'fiord', overlay: true },
  { key: 'liberty', name: 'Gündüz', url: BASE + 'liberty', overlay: false },
];

// ---------- Kateqoriyalar ----------
const CATS = [
  { key: 'food', label: '🍽 Yemək', color: '#fb923c',
    tags: ['restaurant', 'cafe', 'fast_food', 'bar', 'pub', 'bakery', 'ice_cream', 'food_court', 'confectionery'] },
  { key: 'pharmacy', label: '💊 Aptek', color: '#34d399', tags: ['pharmacy', 'chemist'] },
  { key: 'shop', label: '🛒 Market', color: '#22d3ee',
    tags: ['supermarket', 'convenience', 'marketplace', 'mall', 'department_store', 'greengrocer', 'grocery'] },
  { key: 'fuel', label: '⛽ Yanacaq', color: '#facc15', tags: ['fuel', 'charging_station'] },
  { key: 'bank', label: '🏧 Bank', color: '#a78bfa', tags: ['bank', 'atm'] },
  { key: 'health', label: '🏥 Xəstəxana', color: '#f87171', tags: ['hospital', 'clinic', 'doctors', 'dentist'] },
  { key: 'bus', label: '🚌 Dayanacaq', color: '#60a5fa',
    tags: ['bus_stop', 'bus_station', 'subway', 'station', 'tram_stop'] },
];

const NAME = ['coalesce', ['get', 'name:az'], ['get', 'name'], ''];
const HEIGHT = ['max', 6, ['to-number', ['coalesce', ['get', 'render_height'], 8]]];
const COLOR_EXPR = ['match', ['get', 'subclass']];
CATS.forEach((c) => {
  COLOR_EXPR.push(c.tags, c.color);
});
COLOR_EXPR.push('#94a3b8');

function poiFilter(cat, q) {
  const f = ['all', ['has', 'name']];
  if (cat) f.push(['match', ['get', 'subclass'], cat.tags, true, false]);
  if (q) {
    f.push(['>=', ['index-of', q.toLowerCase(), ['downcase', ['to-string', NAME]]], 0]);
  }
  return f;
}

// ---------- Offline paketlər ----------
// bounds: [[şimal-şərq lng, lat], [cənub-qərb lng, lat]]
const REGIONS = [
  { id: 'dunya', title: 'Dünya (az detallı)', bounds: [[180, 85], [-180, -85]], minZoom: 0, maxZoom: 5 },
  { id: 'aze', title: 'Azərbaycan', bounds: [[50.9, 41.95], [44.7, 38.3]], minZoom: 6, maxZoom: 11 },
  { id: 'baki', title: 'Bakı (ən detallı)', bounds: [[50.25, 40.55], [49.55, 40.2]], minZoom: 12, maxZoom: 16 },
];

export default function MapScreen({ visible, onClose }) {
  useEffect(() => {
    if (!visible) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose && onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!visible) return null;
  return <MapInner onClose={onClose} />;
}

function MapInner({ onClose }) {
  const [styleIdx, setStyleIdx] = useState(0);
  const [is3D, setIs3D] = useState(true);
  const [follow, setFollow] = useState(false);
  const [query, setQuery] = useState('');
  const [catKey, setCatKey] = useState(null);
  const [sheet, setSheet] = useState(false);
  const [downloaded, setDownloaded] = useState({});
  const [progress, setProgress] = useState({});
  const [msg, setMsg] = useState('');

  const style = STYLES[styleIdx];
  const cat = CATS.find((c) => c.key === catKey) || null;
  const q = query.trim();
  const searching = !!cat || q.length > 0;

  useEffect(() => {
    (async () => {
      if (Platform.OS === 'android') {
        try {
          await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
        } catch (e) {}
      }
      refreshPacks();
    })();
  }, []);

  async function refreshPacks() {
    try {
      offline.setTileCountLimit(300000);
      const packs = await offline.getPacks();
      const d = {};
      (packs || []).forEach((p) => {
        const n = p && (p.name || (p.metadata && p.metadata.name));
        if (n) d[n] = true;
      });
      setDownloaded(d);
    } catch (e) {
      setMsg('Paketləri oxumaq olmadı: ' + String((e && e.message) || e));
    }
  }

  async function downloadRegion(r) {
    const name = r.id + '-' + style.key;
    setMsg('');
    try {
      setProgress((p) => ({ ...p, [name]: 0 }));
      await offline.createPack(
        {
          name,
          styleURL: style.url,
          minZoom: r.minZoom,
          maxZoom: r.maxZoom,
          bounds: r.bounds,
        },
        (region, status) => {
          const pct = Math.round((status && status.percentage) || 0);
          setProgress((p) => ({ ...p, [name]: pct }));
          if (pct >= 100) {
            setDownloaded((d) => ({ ...d, [name]: true }));
            setProgress((p) => ({ ...p, [name]: undefined }));
          }
        },
        (region, err) => {
          setMsg('Yükləmə xətası: ' + String((err && err.message) || err));
        }
      );
    } catch (e) {
      setMsg('Yükləmə xətası: ' + String((e && e.message) || e));
      setProgress((p) => ({ ...p, [name]: undefined }));
    }
  }

  async function removeRegion(r) {
    const name = r.id + '-' + style.key;
    try {
      await offline.deletePack(name);
      refreshPacks();
    } catch (e) {
      setMsg('Silmək olmadı: ' + String((e && e.message) || e));
    }
  }

  async function removeAll() {
    try {
      const packs = await offline.getPacks();
      for (const p of packs || []) {
        const n = p && (p.name || (p.metadata && p.metadata.name));
        if (n) await offline.deletePack(n);
      }
      setDownloaded({});
    } catch (e) {
      setMsg('Silmək olmadı: ' + String((e && e.message) || e));
    }
  }

  const poiMinZoom = searching ? 12.5 : 16;

  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={s.root}>
        <MapView
          style={s.map}
          styleURL={style.url}
          logoEnabled={false}
          attributionEnabled={false}
          compassEnabled={true}
          pitchEnabled={true}
          rotateEnabled={true}
        >
          <Camera
            zoomLevel={follow ? 17 : 14.5}
            pitch={is3D ? 60 : 0}
            centerCoordinate={follow ? undefined : [49.8671, 40.4093]}
            followUserLocation={follow}
            followUserMode="normal"
            followZoomLevel={17}
            followPitch={is3D ? 60 : 0}
            animationDuration={800}
          />
          <UserLocation visible={true} showsUserHeadingIndicator={true} />

          {Light ? (
            <Light style={{ anchor: 'map', position: [1.2, 210, 40], color: '#dfe9ff', intensity: 0.55 }} />
          ) : null}

          {style.overlay && VectorSource ? (
            <VectorSource id="ofm-extra" url={TILEJSON}>
              {/* 3D binalar: hündürlüyə görə rəng */}
              <FillExtrusionLayer
                id="x-3d"
                sourceLayerID="building"
                minZoomLevel={14}
                style={{
                  fillExtrusionHeight: HEIGHT,
                  fillExtrusionBase: ['to-number', ['coalesce', ['get', 'render_min_height'], 0]],
                  fillExtrusionColor: [
                    'interpolate', ['linear'], HEIGHT,
                    6, '#262c3b',
                    30, '#3a4560',
                    100, '#59678a',
                  ],
                  fillExtrusionOpacity: 0.93,
                  fillExtrusionVerticalGradient: true,
                }}
              />

              {/* Ev nömrələri */}
              <SymbolLayer
                id="x-housenumber"
                sourceLayerID="housenumber"
                minZoomLevel={17}
                style={{
                  textField: ['get', 'housenumber'],
                  textSize: 11,
                  textColor: '#9fb0c8',
                  textHaloColor: '#0b1220',
                  textHaloWidth: 1.2,
                  textFont: ['Noto Sans Regular'],
                  textAllowOverlap: false,
                }}
              />

              {/* Məkan nöqtələri */}
              <CircleLayer
                id="x-poi-dot"
                sourceLayerID="poi"
                minZoomLevel={poiMinZoom}
                filter={poiFilter(cat, q)}
                style={{
                  circleRadius: ['interpolate', ['linear'], ['zoom'], 13, searching ? 5 : 3, 18, searching ? 9 : 6],
                  circleColor: COLOR_EXPR,
                  circleStrokeColor: '#0b1220',
                  circleStrokeWidth: 1.5,
                }}
              />

              {/* Məkan adları */}
              <SymbolLayer
                id="x-poi-label"
                sourceLayerID="poi"
                minZoomLevel={poiMinZoom + 0.5}
                filter={poiFilter(cat, q)}
                style={{
                  textField: NAME,
                  textSize: 12,
                  textColor: '#e2e8f0',
                  textHaloColor: '#0b1220',
                  textHaloWidth: 1.4,
                  textFont: ['Noto Sans Regular'],
                  textOffset: [0, 0.9],
                  textAnchor: 'top',
                  textMaxWidth: 8,
                  textOptional: true,
                }}
              />
            </VectorSource>
          ) : null}
        </MapView>

        {/* Üst düymələr */}
        <View style={s.top}>
          <TouchableOpacity style={s.round} onPress={onClose}>
            <Text style={s.roundText}>✕</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }} />
          <TouchableOpacity style={s.round} onPress={() => setIs3D((v) => !v)}>
            <Text style={s.roundText}>{is3D ? '3D' : '2D'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.round, follow && s.roundOn]} onPress={() => setFollow((v) => !v)}>
            <Text style={s.roundText}>◎</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.round} onPress={() => setStyleIdx((i) => (i + 1) % STYLES.length)}>
            <Text style={s.roundText}>🎨</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.round} onPress={() => setSheet((v) => !v)}>
            <Text style={s.roundText}>⬇</Text>
          </TouchableOpacity>
        </View>
        <Text style={s.styleName}>{style.name}</Text>

        {/* Offline paketlər */}
        {sheet && (
          <View style={s.sheet}>
            <Text style={s.title}>Offline xəritələr · {style.name}</Text>
            {REGIONS.map((r) => {
              const name = r.id + '-' + style.key;
              const pct = progress[name];
              const done = downloaded[name];
              return (
                <View key={name} style={s.row}>
                  <Text style={s.rowText}>{r.title}</Text>
                  {done ? (
                    <TouchableOpacity onPress={() => removeRegion(r)}>
                      <Text style={s.ok}>Hazırdır ✓ (sil)</Text>
                    </TouchableOpacity>
                  ) : pct !== undefined ? (
                    <Text style={s.pct}>{pct}%</Text>
                  ) : (
                    <TouchableOpacity style={s.btn} onPress={() => downloadRegion(r)}>
                      <Text style={s.btnText}>Yüklə</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
            <Text style={s.hint}>
              Wi-Fi ilə yüklə. Bakı yüzlərlə MB ola bilər. Başqa üslubu da offline istəyirsənsə, üslubu
              seçib yenə "Yüklə" bas (məlumat təkrar yüklənmir).
            </Text>
            <TouchableOpacity onPress={removeAll}>
              <Text style={s.danger}>🗑 Hamısını sil</Text>
            </TouchableOpacity>
            {!!msg && <Text style={s.err}>{msg}</Text>}
          </View>
        )}

        {/* Alt panel: axtarış + kateqoriyalar */}
        <View style={s.bottom}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Xəritədə axtar (ad yaz)..."
            placeholderTextColor="#64748b"
            style={s.input}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
            {CATS.map((c) => {
              const on = c.key === catKey;
              return (
                <TouchableOpacity
                  key={c.key}
                  style={[s.cat, on && { backgroundColor: c.color }]}
                  onPress={() => setCatKey(on ? null : c.key)}
                >
                  <Text style={[s.catText, on && { color: '#0a1424' }]}>{c.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <Text style={s.attr}>© OpenStreetMap · OpenFreeMap · OpenMapTiles</Text>
        </View>
      </View>
    </View>
  );
}

const NAVY = '#0a1424';
const CYAN = '#22d3ee';

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: NAVY },
  map: { flex: 1 },
  top: {
    position: 'absolute',
    top: 14,
    left: 12,
    right: 12,
    flexDirection: 'row',
    gap: 8,
  },
  round: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(10,20,36,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundOn: { backgroundColor: 'rgba(34,211,238,0.35)' },
  roundText: { color: '#e6faff', fontSize: 17 },
  styleName: {
    position: 'absolute',
    top: 68,
    right: 16,
    color: '#cbd5e1',
    fontSize: 11,
  },
  sheet: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 90,
    backgroundColor: 'rgba(10,20,36,0.95)',
    borderRadius: 16,
    padding: 14,
  },
  title: { color: CYAN, fontSize: 15, marginBottom: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  rowText: { color: '#e6faff', fontSize: 14 },
  btn: { backgroundColor: CYAN, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 14 },
  btnText: { color: NAVY, fontSize: 14 },
  ok: { color: '#4ade80', fontSize: 13 },
  pct: { color: CYAN, fontSize: 14 },
  hint: { color: '#94a3b8', fontSize: 11, marginTop: 8 },
  danger: { color: '#f87171', fontSize: 13, marginTop: 10 },
  err: { color: '#f87171', marginTop: 8, fontSize: 12 },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10,20,36,0.94)',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 14,
    paddingBottom: 12,
  },
  input: {
    backgroundColor: '#1e2535',
    color: '#e6faff',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  cat: {
    backgroundColor: '#1e2535',
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginRight: 8,
  },
  catText: { color: '#e6faff', fontSize: 14 },
  attr: { color: '#64748b', fontSize: 10, marginTop: 10, textAlign: 'center' },
});
    
