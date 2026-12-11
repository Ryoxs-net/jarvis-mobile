// MapScreen.js — Aze Ai / jarvis-mobile
// DÜZƏLİŞ 1: "visible" false olanda heç nə çəkilmir (əvvəl həmişə çat ekranının altında görünürdü).
// DÜZƏLİŞ 2: açılanda bütün ekranı örtən üst qat (absoluteFill) olur.
// DÜZƏLİŞ 3: qaranlıq rejim (OpenFreeMap "liberty" stili avtomatik tündləşdirilir və yadda saxlanır).
// Rayon-rayon offline yükləmə, silmə, ölçü və boş yer göstəricisi saxlanılıb.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  StatusBar,
  BackHandler,
  useWindowDimensions,
} from 'react-native';
import MapLibreGL from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { STYLE_URL, FileSystem, loadDarkStyle } from './mapStyle';
import MapSearch from './MapSearch';

try {
  MapLibreGL.setAccessToken(null);
} catch (e) {}

const OFFLINE = MapLibreGL.offlineManager || MapLibreGL.OfflineManager;
const PACK_PREFIX = 'aze_';

// bounds: sw = [lng, lat] (cənub-qərb), ne = [lng, lat] (şimal-şərq)
const REGIONS = [
  { id: 'baki', name: 'Bakı + Abşeron', sw: [49.55, 40.2], ne: [50.45, 40.62], minZoom: 6, maxZoom: 14, mb: 70 },
  { id: 'sumqayit', name: 'Sumqayıt', sw: [49.5, 40.5], ne: [49.85, 40.7], minZoom: 6, maxZoom: 14, mb: 25 },
  { id: 'gence', name: 'Gəncə', sw: [46.2, 40.55], ne: [46.5, 40.78], minZoom: 6, maxZoom: 14, mb: 25 },
  { id: 'qarabag', name: 'Qarabağ', sw: [46.0, 39.0], ne: [47.4, 40.2], minZoom: 6, maxZoom: 13, mb: 35 },
  { id: 'seki', name: 'Şəki', sw: [46.9, 41.0], ne: [47.5, 41.5], minZoom: 6, maxZoom: 13, mb: 20 },
  { id: 'mingecevir', name: 'Mingəçevir', sw: [46.8, 40.6], ne: [47.4, 41.0], minZoom: 6, maxZoom: 13, mb: 15 },
  { id: 'lenkeran', name: 'Lənkəran', sw: [48.5, 38.55], ne: [49.1, 39.0], minZoom: 6, maxZoom: 13, mb: 20 },
  { id: 'naxcivan', name: 'Naxçıvan', sw: [44.75, 38.85], ne: [46.2, 39.85], minZoom: 6, maxZoom: 13, mb: 35 },
  { id: 'olke', name: 'Azərbaycan (az detallı)', sw: [44.7, 38.3], ne: [51.0, 42.0], minZoom: 0, maxZoom: 9, mb: 10 },
];

const fmtBytes = (b) => {
  if (!b || b <= 0) return '0 MB';
  const mb = b / (1024 * 1024);
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
};

// ---------------------------------------------------------------------------
// Xarici komponent: visible false olanda heç nə çəkmir
// ---------------------------------------------------------------------------
export default function MapScreen(props) {
  if (props.visible === false) return null;
  const onClose =
    props.onClose || props.onBack || (props.navigation && props.navigation.goBack) || null;
  return (
    <View style={s.overlay}>
      <MapInner onClose={onClose} />
    </View>
  );
}

function MapInner({ onClose }) {
  const { height: winH } = useWindowDimensions();
  const cameraRef = useRef(null);
  const [styleSrc, setStyleSrc] = useState(null);
  const [is3D, setIs3D] = useState(true);
  const [panelOpen, setPanelOpen] = useState(false);
  const [packs, setPacks] = useState({});
  const [selected, setSelected] = useState({});
  const [freeBytes, setFreeBytes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [hasLocPerm, setHasLocPerm] = useState(false);
  const [overlay, setOverlay] = useState({ place: null, route: null, color: '#2ee6a6', dash: false });

  const close = useCallback(() => {
    if (onClose) onClose();
  }, [onClose]);

  // Geri düyməsi xəritəni bağlasın
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (panelOpen) {
        setPanelOpen(false);
        return true;
      }
      close();
      return true;
    });
    return () => sub.remove();
  }, [panelOpen, close]);

  // Qaranlıq stili yüklə
  useEffect(() => {
    let alive = true;
    (async () => {
      const t = await loadDarkStyle();
      if (alive) setStyleSrc(t || STYLE_URL);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const setPack = useCallback((id, data) => {
    setPacks((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), ...data } }));
  }, []);

  const refreshFree = useCallback(async () => {
    try {
      if (FileSystem && FileSystem.getFreeDiskStorageAsync) {
        setFreeBytes(await FileSystem.getFreeDiskStorageAsync());
      }
    } catch (e) {}
  }, []);

  const refreshPacks = useCallback(async () => {
    try {
      const list = (await OFFLINE.getPacks()) || [];
      const next = {};
      for (const p of list) {
        if (!p || !p.name || !String(p.name).startsWith(PACK_PREFIX)) continue;
        const id = String(p.name).slice(PACK_PREFIX.length);
        let st = null;
        try {
          st = await p.status();
        } catch (e) {}
        const pct = (st && st.percentage) || 0;
        next[id] = {
          state: pct >= 100 ? 'ready' : 'partial',
          pct,
          bytes: (st && st.completedResourceSize) || 0,
        };
      }
      setPacks((prev) => {
        const merged = { ...next };
        Object.keys(prev).forEach((id) => {
          if (prev[id].state === 'downloading') merged[id] = prev[id];
        });
        return merged;
      });
    } catch (e) {}
    refreshFree();
  }, [refreshFree]);

  useEffect(() => {
    try {
      OFFLINE.setTileCountLimit(300000);
      OFFLINE.setProgressEventThrottle(500);
    } catch (e) {}
    refreshPacks();
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        setHasLocPerm(status === 'granted');
      } catch (e) {}
    })();
  }, [refreshPacks]);

  const downloadOne = (r) =>
    new Promise((resolve) => {
      let finished = false;
      const finish = (data) => {
        if (finished) return;
        finished = true;
        setPack(r.id, data);
        resolve();
      };
      setPack(r.id, { state: 'downloading', pct: 0, bytes: 0 });
      (async () => {
        try {
          try {
            await OFFLINE.deletePack(PACK_PREFIX + r.id);
          } catch (e) {}
          // Paket orijinal stil URL ilə yüklənir (tile, şrift, ikon keşə düşür).
          // Qaranlıq stil eyni mənbələrə baxdığı üçün oflayn da işləyir.
          await OFFLINE.createPack(
            {
              name: PACK_PREFIX + r.id,
              styleURL: STYLE_URL,
              bounds: [r.ne, r.sw],
              minZoom: r.minZoom,
              maxZoom: r.maxZoom,
            },
            (pack, status) => {
              const pct = (status && status.percentage) || 0;
              const bytes = (status && status.completedResourceSize) || 0;
              if (pct >= 100 || (status && status.state === 2)) {
                finish({ state: 'ready', pct: 100, bytes });
              } else if (!finished) {
                setPack(r.id, { state: 'downloading', pct, bytes });
              }
            },
            () => finish({ state: 'error' })
          );
        } catch (e) {
          finish({ state: 'error' });
        }
      })();
    });

  const downloadSelected = async () => {
    const todo = REGIONS.filter((r) => selected[r.id] && (!packs[r.id] || packs[r.id].state !== 'ready'));
    if (!todo.length) {
      Alert.alert('Rayon seçilməyib', 'Yükləmək istədiyin rayonlara toxun.');
      return;
    }
    const need = todo.reduce((sum, r) => sum + r.mb, 0) * 1024 * 1024;
    if (freeBytes != null && need * 1.5 > freeBytes) {
      Alert.alert('Yer çatmır', `Təxminən ${fmtBytes(need)} lazımdır, boş yer: ${fmtBytes(freeBytes)}.`);
      return;
    }
    setBusy(true);
    setSelected({});
    for (const r of todo) {
      // eslint-disable-next-line no-await-in-loop
      await downloadOne(r);
    }
    setBusy(false);
    refreshPacks();
  };

  const deleteOne = async (r) => {
    try {
      await OFFLINE.deletePack(PACK_PREFIX + r.id);
    } catch (e) {}
    setPacks((prev) => {
      const n = { ...prev };
      delete n[r.id];
      return n;
    });
    refreshPacks();
  };

  const deleteAll = () => {
    Alert.alert('Hamısını sil?', 'Bütün offline xəritələr silinəcək.', [
      { text: 'Ləğv et', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          for (const r of REGIONS) {
            try {
              // eslint-disable-next-line no-await-in-loop
              await OFFLINE.deletePack(PACK_PREFIX + r.id);
            } catch (e) {}
          }
          setPacks({});
          refreshPacks();
        },
      },
    ]);
  };

  const goToRegion = (r) => {
    setPanelOpen(false);
    if (cameraRef.current) {
      cameraRef.current.fitBounds(r.ne, r.sw, [80, 40, 80, 40], 800);
    }
  };

  const toggle3D = () => {
    const next = !is3D;
    setIs3D(next);
    if (cameraRef.current) {
      cameraRef.current.setCamera({ pitch: next ? 60 : 0, animationDuration: 500 });
    }
  };

  const locate = async () => {
    try {
      if (!hasLocPerm) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        setHasLocPerm(true);
      }
      const pos = await Location.getCurrentPositionAsync({});
      if (cameraRef.current) {
        cameraRef.current.setCamera({
          centerCoordinate: [pos.coords.longitude, pos.coords.latitude],
          zoomLevel: 15,
          animationDuration: 800,
        });
      }
    } catch (e) {
      Alert.alert('Yer tapılmadı', 'GPS-i yoxla.');
    }
  };

  // Marşrutun başlanğıcı: telefonun yeri
  const getStart = async () => {
    try {
      if (!hasLocPerm) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('İcazə lazımdır', 'Marşrut üçün məkan icazəsini ver.');
          return null;
        }
        setHasLocPerm(true);
      }
      const pos = await Location.getCurrentPositionAsync({});
      return [pos.coords.longitude, pos.coords.latitude];
    } catch (e) {
      Alert.alert('Yer tapılmadı', 'GPS-i yoxla.');
      return null;
    }
  };

  const readyCount = Object.values(packs).filter((p) => p.state === 'ready').length;
  const selCount = Object.keys(selected).filter((k) => selected[k]).length;
  const isJson = !!styleSrc && styleSrc.trim().charAt(0) === '{';

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" />

      {styleSrc ? (
        <MapLibreGL.MapView
          style={s.map}
          mapStyle={styleSrc}
          styleURL={isJson ? undefined : styleSrc}
          styleJSON={isJson ? styleSrc : undefined}
          logoEnabled={false}
          attributionEnabled
          attributionPosition={{ bottom: 8, left: 8 }}
          compassEnabled
          rotateEnabled
          pitchEnabled
        >
          <MapLibreGL.Camera
            ref={cameraRef}
            defaultSettings={{
              centerCoordinate: [49.8671, 40.4093],
              zoomLevel: 12,
              pitch: 60,
            }}
          />
          {hasLocPerm ? <MapLibreGL.UserLocation visible androidRenderMode="normal" /> : null}
          <MapLibreGL.Images images={{ 'aze-wall': require('./aze_wall.png') }} />
          {overlay.route ? (
            <MapLibreGL.ShapeSource
              id="aze-route"
              shape={{
                type: 'Feature',
                properties: {},
                geometry: { type: 'LineString', coordinates: overlay.route },
              }}
            >
              <MapLibreGL.LineLayer
                id="aze-route-casing"
                style={{ lineColor: '#06121f', lineWidth: 9, lineCap: 'round', lineJoin: 'round' }}
              />
              <MapLibreGL.LineLayer
                id="aze-route-line"
                style={{
                  lineColor: overlay.color || '#2ee6a6',
                  lineWidth: 5,
                  lineCap: 'round',
                  lineJoin: 'round',
                  ...(overlay.dash ? { lineDasharray: [0.1, 1.8] } : {}),
                }}
              />
            </MapLibreGL.ShapeSource>
          ) : null}
          {overlay.place ? (
            <MapLibreGL.ShapeSource
              id="aze-place"
              shape={{
                type: 'Feature',
                properties: {},
                geometry: { type: 'Point', coordinates: overlay.place },
              }}
            >
              <MapLibreGL.CircleLayer
                id="aze-place-halo"
                style={{ circleRadius: 16, circleColor: 'rgba(46,230,166,0.28)' }}
              />
              <MapLibreGL.CircleLayer
                id="aze-place-dot"
                style={{
                  circleRadius: 7,
                  circleColor: '#2ee6a6',
                  circleStrokeColor: '#ffffff',
                  circleStrokeWidth: 2.5,
                }}
              />
            </MapLibreGL.ShapeSource>
          ) : null}
        </MapLibreGL.MapView>
      ) : (
        <View style={s.loading}>
          <ActivityIndicator color="#2ee6a6" size="large" />
          <Text style={s.loadingTxt}>Xəritə hazırlanır…</Text>
        </View>
      )}

      {/* Üst düymələr */}
      <View style={s.topRow} pointerEvents="box-none">
        <TouchableOpacity style={s.roundBtn} onPress={close}>
          <Text style={s.roundTxt}>✕</Text>
        </TouchableOpacity>
        <View style={s.topRight}>
          <TouchableOpacity style={s.roundBtn} onPress={toggle3D}>
            <Text style={s.roundTxt}>{is3D ? '3D' : '2D'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.roundBtn} onPress={locate}>
            <Text style={s.roundTxt}>◎</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.roundBtn, panelOpen && s.roundBtnActive]}
            onPress={() => {
              setPanelOpen((v) => !v);
              refreshPacks();
            }}
          >
            <Text style={s.roundTxt}>⬇</Text>
            {readyCount > 0 ? (
              <View style={s.badge}>
                <Text style={s.badgeTxt}>{readyCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>
      </View>

      {/* Offline xəritələr paneli */}
      {panelOpen ? (
        <View style={s.panel}>
          <View style={s.panelHead}>
            <Text style={s.panelTitle}>Offline xəritələr</Text>
            <Text style={s.panelFree}>
              Boş yer: {freeBytes != null ? fmtBytes(freeBytes) : '—'}
            </Text>
          </View>
          <Text style={s.hint}>
            İstədiyin rayonlara toxun, sonra “Yüklə”. Wi-Fi ilə yüklə. Silmək üçün 🗑.
          </Text>

          <ScrollView style={{ maxHeight: Math.max(220, winH * 0.45) }}>
            {REGIONS.map((r) => {
              const p = packs[r.id];
              const state = p ? p.state : 'none';
              const isSel = !!selected[r.id];
              return (
                <TouchableOpacity
                  key={r.id}
                  style={s.row}
                  activeOpacity={0.7}
                  onPress={() => {
                    if (state === 'ready') goToRegion(r);
                    else if (state !== 'downloading')
                      setSelected((prev) => ({ ...prev, [r.id]: !prev[r.id] }));
                  }}
                >
                  <View style={[s.check, isSel && s.checkOn, state === 'ready' && s.checkReady]}>
                    <Text style={s.checkTxt}>{state === 'ready' ? '✓' : isSel ? '✓' : ''}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.rName}>{r.name}</Text>
                    <Text style={s.rSub}>
                      {state === 'ready'
                        ? `Hazırdır · ${fmtBytes(p.bytes)}`
                        : state === 'downloading'
                        ? `Yüklənir… ${Math.round(p.pct)}% · ${fmtBytes(p.bytes)}`
                        : state === 'partial'
                        ? `Yarımçıq (${Math.round(p.pct)}%) · yenidən yüklə`
                        : state === 'error'
                        ? 'Xəta — internetə baxıb yenidən yüklə'
                        : `~${r.mb} MB (təxmini)`}
                    </Text>
                    {state === 'downloading' ? (
                      <View style={s.barBg}>
                        <View style={[s.barFill, { width: `${Math.min(100, p.pct)}%` }]} />
                      </View>
                    ) : null}
                  </View>
                  {state === 'downloading' ? (
                    <ActivityIndicator color="#2ee6a6" />
                  ) : state !== 'none' && state !== 'error' ? (
                    <TouchableOpacity onPress={() => deleteOne(r)} hitSlop={10}>
                      <Text style={s.trash}>🗑</Text>
                    </TouchableOpacity>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={s.footer}>
            <TouchableOpacity
              style={[s.dlBtn, (busy || !selCount) && { opacity: 0.5 }]}
              disabled={busy || !selCount}
              onPress={downloadSelected}
            >
              <Text style={s.dlTxt}>
                {busy ? 'Yüklənir…' : selCount ? `Yüklə (${selCount})` : 'Yüklə'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.delBtn} onPress={deleteAll} disabled={!readyCount && !busy}>
              <Text style={s.delTxt}>Hamısını sil</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Axtarış və marşrut */}
      <MapSearch cameraRef={cameraRef} getStart={getStart} onOverlay={setOverlay} />
    </View>
  );
}

const s = StyleSheet.create({
  // tam ekran üst qat
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    elevation: 9999,
    backgroundColor: '#0b0f14',
  },
  root: { flex: 1, backgroundColor: '#0b0f14' },
  map: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b0f14' },
  loadingTxt: { color: '#94a3b8', marginTop: 12, fontSize: 14 },
  topRow: {
    position: 'absolute',
    top: 24,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topRight: { flexDirection: 'row' },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(17,24,39,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  roundBtnActive: { backgroundColor: '#12665a' },
  roundTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#2ee6a6',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeTxt: { color: '#06281f', fontSize: 11, fontWeight: '800' },
  panel: {
    position: 'absolute',
    top: 78,
    left: 10,
    right: 10,
    backgroundColor: 'rgba(15,21,35,0.97)',
    borderRadius: 16,
    padding: 14,
  },
  panelHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelTitle: { color: '#2ee6a6', fontSize: 16, fontWeight: '700' },
  panelFree: { color: '#cbd5e1', fontSize: 13 },
  hint: { color: '#94a3b8', fontSize: 12, marginTop: 6, marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#26324a',
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#475569',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  checkOn: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  checkReady: { backgroundColor: '#12805f', borde
