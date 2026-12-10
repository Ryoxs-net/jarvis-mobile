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

let FileSystem = null;
try {
  // eslint-disable-next-line global-require
  FileSystem = require('expo-file-system/legacy');
} catch (e) {
  try {
    // eslint-disable-next-line global-require
    FileSystem = require('expo-file-system');
  } catch (e2) {
    FileSystem = null;
  }
}

try {
  MapLibreGL.setAccessToken(null);
} catch (e) {}

const OFFLINE = MapLibreGL.offlineManager || MapLibreGL.OfflineManager;
const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const PACK_PREFIX = 'aze_';
const DARK_FILE =
  FileSystem && FileSystem.documentDirectory
    ? FileSystem.documentDirectory + 'aze_dark_style_v2.json'
    : null;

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
// Qaranlıq stil: liberty stilinin bütün rənglərini tündləşdirir
// ---------------------------------------------------------------------------
function rgbToHsl(r, g, b, a) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l, a };
}

function parseColor(str) {
  let m = str.match(/^#([0-9a-f]{3})$/i);
  if (m) {
    const x = m[1];
    return rgbToHsl(
      parseInt(x[0] + x[0], 16),
      parseInt(x[1] + x[1], 16),
      parseInt(x[2] + x[2], 16),
      1
    );
  }
  m = str.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (m) {
    const x = m[1];
    return rgbToHsl(
      parseInt(x.slice(0, 2), 16),
      parseInt(x.slice(2, 4), 16),
      parseInt(x.slice(4, 6), 16),
      m[2] ? parseInt(m[2], 16) / 255 : 1
    );
  }
  m = str.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x));
    if (p.length < 3 || p.some((x) => Number.isNaN(x))) return null;
    return rgbToHsl(p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]);
  }
  m = str.match(/^hsla?\(([^)]+)\)$/i);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x));
    if (p.length < 3 || p.some((x) => Number.isNaN(x))) return null;
    return { h: p[0], s: p[1] / 100, l: p[2] / 100, a: p[3] === undefined ? 1 : p[3] };
  }
  return null;
}

function recolor(str, kind) {
  const c = parseColor(str);
  if (!c) return str;
  let l2;
  if (kind === 'road') l2 = 0.16 + c.l * 0.42; // yollar fondan açıq qalsın
  else if (kind === 'building') l2 = 0.17 + (1 - c.l) * 0.22;
  else l2 = 0.07 + (1 - c.l) * 0.33; // əsas: işıqlığı çevir
  const s2 = Math.min(c.s * 0.75, 0.7);
  return `hsla(${Math.round(c.h)}, ${Math.round(s2 * 100)}%, ${Math.round(l2 * 100)}%, ${Number(
    c.a.toFixed(3)
  )})`;
}

function walk(v, kind) {
  if (typeof v === 'string') return recolor(v, kind);
  if (Array.isArray(v)) return v.map((x) => walk(x, kind));
  if (v && typeof v === 'object') {
    const o = {};
    Object.keys(v).forEach((k) => {
      o[k] = walk(v[k], kind);
    });
    return o;
  }
  return v;
}

const ROAD_RE =
  /road|bridge|tunnel|highway|motorway|path|street|link|ramp|rail|transit|aeroway|runway|taxiway|pier|trunk|primary|secondary|tertiary|minor|service|track|ferry/;

function darkenStyle(style) {
  const out = JSON.parse(JSON.stringify(style));
  out.layers = (out.layers || []).map((l) => {
    if (!l.paint) return l;
    const id = String(l.id || '');
    let kind = 'base';
    if (l.type === 'fill-extrusion' || (l.type === 'fill' && /building/.test(id))) {
      kind = 'building';
    } else if ((l.type === 'line' || l.type === 'fill') && ROAD_RE.test(id) && !/label|name/.test(id)) {
      kind = 'road';
    }
    return { ...l, paint: walk(l.paint, kind) };
  });
  return out;
}

// Əvvəlcə yadda saxlanan qaranlıq stili oxuyur, yoxdursa internetdən götürüb yadda saxlayır.
async function loadDarkStyle() {
  if (DARK_FILE) {
    try {
      const t = await FileSystem.readAsStringAsync(DARK_FILE);
      if (t && t.length > 1000) return t;
    } catch (e) {}
  }
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 8000);
    const res = await fetch(STYLE_URL, ctrl ? { signal: ctrl.signal } : undefined);
    clearTimeout(timer);
    const json = await res.json();
    const text = JSON.stringify(darkenStyle(json));
    if (DARK_FILE) {
      try {
        await FileSystem.writeAsStringAsync(DARK_FILE, text);
      } catch (e) {}
    }
    return text;
  } catch (e) {
    return null;
  }
}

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

      {/* Axtarış sətri (2-ci addımda işləyəcək) */}
      <View style={s.searchBar}>
        <Text style={s.searchTxt}>🔍  Axtar (tezliklə)</Text>
      </View>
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
  root: { flex: 1, backgroundC
