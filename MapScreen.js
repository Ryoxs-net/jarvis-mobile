import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, StatusBar, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ML from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';

// Kitabxananın həm default, həm də named export versiyası ilə işləsin
const MapLibreGL = ML.default ?? ML;
const { MapView, Camera, UserLocation, offlineManager } = MapLibreGL;

// Pulsuz, açar tələb etməyən vektor xəritə (3D binalar daxildir)
const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const PACK_NAME = 'aze-ai-offline-map';
const BG = '#0b0f1a';

export default function MapScreen({ visible, onClose }) {
  const camRef = useRef(null);
  const [pos, setPos] = useState(null); // [lng, lat]
  const [perm, setPerm] = useState(null);
  const [hasPack, setHasPack] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [percent, setPercent] = useState(0);
  const [msg, setMsg] = useState('');
  const [tilt3d, setTilt3d] = useState(true);
  const [follow, setFollow] = useState(true);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    (async () => {
      try {
        const p = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        setPerm(p.granted);
        if (!p.granted) return;
        // Əvvəlcə son məlum yer (sürətli), sonra dəqiq yer
        const last = await Location.getLastKnownPositionAsync();
        if (last && !cancelled) setPos([last.coords.longitude, last.coords.latitude]);
        const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!cancelled) setPos([cur.coords.longitude, cur.coords.latitude]);
      } catch (e) {
        if (!cancelled) setMsg('Yer tapılmadı: ' + (e.message || e));
      }
      try {
        const packs = await offlineManager.getPacks();
        if (!cancelled) setHasPack(packs.some((pk) => pk.name === PACK_NAME));
      } catch (e) {}
    })();
    return () => {
      cancelled = true;
    };
  }, [visible]);

  async function downloadMap() {
    if (!pos || downloading) {
      if (!pos) setMsg('Əvvəlcə yerin tapılmalıdır, bir az gözlə.');
      return;
    }
    setDownloading(true);
    setPercent(0);
    setMsg('Xəritə yüklənir (internet lazımdır)...');
    try {
      try {
        offlineManager.setTileCountLimit(30000);
      } catch (e) {}
      const [lng, lat] = pos;
      await offlineManager.createPack(
        {
          name: PACK_NAME,
          styleURL: STYLE_URL,
          minZoom: 8,
          maxZoom: 15,
          // [şimal-şərq, cənub-qərb]: ətrafında təxminən 40x25 km
          bounds: [
            [lng + 0.2, lat + 0.12],
            [lng - 0.2, lat - 0.12],
          ],
        },
        (pack, status) => {
          const pc = Math.round(status?.percentage ?? 0);
          setPercent(pc);
          if (pc >= 100 || status?.state === 'complete') {
            setDownloading(false);
            setHasPack(true);
            setMsg('Hazırdır! Xəritə artıq internetsiz açılır.');
          }
        },
        (pack, err) => {
          setDownloading(false);
          setMsg('Yükləmə xətası: ' + (err?.message || 'naməlum'));
        }
      );
    } catch (e) {
      setDownloading(false);
      setMsg('Yükləmə xətası: ' + (e.message || e));
    }
  }

  async function deleteMap() {
    try {
      await offlineManager.deletePack(PACK_NAME);
      setHasPack(false);
      setMsg('Oflayn xəritə silindi.');
    } catch (e) {
      setMsg('Silinmədi: ' + (e.message || e));
    }
  }

  function toggleTilt() {
    const next = !tilt3d;
    setTilt3d(next);
    try {
      camRef.current?.setCamera({ pitch: next ? 60 : 0, animationDuration: 600 });
    } catch (e) {}
  }

  function recenter() {
    setFollow(true);
    if (pos) {
      try {
        camRef.current?.setCamera({
          centerCoordinate: pos,
          zoomLevel: 16,
          pitch: tilt3d ? 60 : 0,
          animationDuration: 600,
        });
      } catch (e) {}
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <StatusBar backgroundColor={BG} barStyle="light-content" />
      <View style={st.root}>
        {perm === false ? (
          <View style={st.center}>
            <Ionicons name="location-outline" size={54} color="#22d3ee" style={{ marginBottom: 12 }} />
            <Text style={st.text}>Yer icazəsi verilməyib. Telefon ayarlarından Aze AI üçün yeri (GPS) aç.</Text>
          </View>
        ) : (
          <MapView
            style={StyleSheet.absoluteFill}
            styleURL={STYLE_URL}
            logoEnabled={false}
            attributionEnabled
            compassEnabled
            onRegionWillChange={(e) => {
              if (e?.properties?.isUserInteraction) setFollow(false);
            }}
          >
            <Camera
              ref={camRef}
              defaultSettings={{
                centerCoordinate: pos || [49.867, 40.409],
                zoomLevel: 16,
                pitch: 60,
              }}
              followUserLocation={follow && !!pos}
              followUserMode="normal"
              followZoomLevel={16}
              followPitch={tilt3d ? 60 : 0}
            />
            <UserLocation visible />
          </MapView>
        )}

        {/* Üst panel */}
        <View style={st.top}>
          <TouchableOpacity style={st.btn} onPress={onClose}>
            <Ionicons name="close" size={22} color="#fff" />
          </TouchableOpacity>
          <View style={{ flex: 1 }} />
          <TouchableOpacity style={st.btn} onPress={toggleTilt}>
            <Text style={st.btnText}>{tilt3d ? '3D' : '2D'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={st.btn} onPress={recenter}>
            <Ionicons name="locate" size={22} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Alt panel */}
        <View style={st.bottom}>
          {downloading ? (
            <View style={st.row}>
              <ActivityIndicator color="#22d3ee" />
              <Text style={st.text}>  Yüklənir... {percent}%</Text>
            </View>
          ) : hasPack ? (
            <View style={st.row}>
              <View style={st.row}>
                <Ionicons name="checkmark-circle" size={20} color="#34d399" />
                <Text style={st.text}>  Oflayn xəritə hazırdır</Text>
              </View>
              <TouchableOpacity style={st.small} onPress={deleteMap}>
                <View style={st.row}>
                  <Ionicons name="trash-outline" size={16} color="#fff" />
                  <Text style={st.smallText}> Sil</Text>
                </View>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={st.dl} onPress={downloadMap}>
              <View style={st.row}>
                <Ionicons name="download-outline" size={20} color="#06202a" />
                <Text style={st.dlText}>  Xəritəni internetsiz üçün yüklə</Text>
              </View>
            </TouchableOpacity>
          )}
          {!!msg && <Text style={st.msg}>{msg}</Text>}
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  big: { fontSize: 50, marginBottom: 12 },
  top: {
    position: 'absolute', top: 40, left: 14, right: 14,
    flexDirection: 'row', alignItems: 'center',
  },
  btn: {
    minWidth: 46, height: 46, borderRadius: 23, paddingHorizontal: 12, marginLeft: 8,
    backgroundColor: 'rgba(11,15,26,0.85)', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  bottom: {
    position: 'absolute', left: 14, right: 14, bottom: 34,
    backgroundColor: 'rgba(11,15,26,0.9)', borderRadius: 18, padding: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  text: { color: '#e5e7eb', fontSize: 14 },
  msg: { color: '#9ca3af', fontSize: 12, marginTop: 8 },
  dl: { backgroundColor: '#22d3ee', borderRadius: 14, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  dlText: { color: '#06202a', fontWeight: '700', fontSize: 15 },
  small: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)' },
  smallText: { color: '#fff', fontSize: 13 },
});
          
