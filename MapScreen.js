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
const WORLD_PACK = 'aze-world';
const BG = '#0b0f1a';

export default function MapScreen({ visible, onClose }) {
  const mapRef = useRef(null);
  const camRef = useRef(null);
  const [pos, setPos] = useState(null); // [lng, lat]
  const [perm, setPerm] = useState(null);
  const [packCount, setPackCount] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [label, setLabel] = useState('');
  const [percent, setPercent] = useState(0);
  const [msg, setMsg] = useState('');
  const [tilt3d, setTilt3d] = useState(true);
  const [follow, setFollow] = useState(true);

  async function refreshPacks() {
    try {
      const packs = await offlineManager.getPacks();
      setPackCount(packs.length);
    } catch (e) {}
  }

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    (async () => {
      try {
        const p = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        setPerm(p.granted);
        if (!p.granted) return;
        const last = await Location.getLastKnownPositionAsync();
        if (last && !cancelled) setPos([last.coords.longitude, last.coords.latitude]);
        const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!cancelled) setPos([cur.coords.longitude, cur.coords.latitude]);
      } catch (e) {
        if (!cancelled) setMsg('Yer tapılmadı: ' + (e.message || e));
      }
      if (!cancelled) refreshPacks();
    })();
    return () => {
      cancelled = true;
    };
  }, [visible]);

  // kind: 'world' = bütün dünya (ümumi görünüş), 'region' = hazırda baxdığın yer
  async function download(kind) {
    if (downloading) return;
    let name;
    let bounds;
    let minZoom;
    let maxZoom;
    let lbl;
    if (kind === 'world') {
      name = WORLD_PACK;
      bounds = [[180, 85], [-180, -85]];
      minZoom = 0;
      maxZoom = 5;
      lbl = 'Dünya xəritəsi';
    } else {
      let c = pos;
      try {
        const ctr = await mapRef.current?.getCenter();
        if (ctr && ctr.length === 2) c = ctr;
      } catch (e) {}
      if (!c) {
        setMsg('Yer hələ tapılmayıb, bir az gözlə.');
        return;
      }
      const [lng, lat] = c;
      name = 'aze-region-' + lat.toFixed(2) + '_' + lng.toFixed(2);
      bounds = [
        [lng + 0.2, Math.min(lat + 0.12, 85)],
        [lng - 0.2, Math.max(lat - 0.12, -85)],
      ];
      minZoom = 6;
      maxZoom = 14;
      lbl = 'Bu bölgə';
    }

    setDownloading(true);
    setLabel(lbl);
    setPercent(0);
    setMsg('İnternet lazımdır, yüklənir...');
    try {
      try {
        offlineManager.setTileCountLimit(30000);
      } catch (e) {}
      try {
        await offlineManager.deletePack(name); // eyni adlı köhnə varsa
      } catch (e) {}
      await offlineManager.createPack(
        { name, styleURL: STYLE_URL, minZoom, maxZoom, bounds },
        (pack, status) => {
          const pc = Math.round(status?.percentage ?? 0);
          setPercent(pc);
          if (pc >= 100) {
            setDownloading(false);
            setMsg(lbl + ' hazırdır. İnternetsiz açılır.');
            refreshPacks();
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

  async function deleteAll() {
    try {
      const packs = await offlineManager.getPacks();
      for (const pk of packs) {
        await offlineManager.deletePack(pk.name);
      }
      setMsg('Bütün oflayn xəritələr silindi.');
      refreshPacks();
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
          zoomLevel: 15,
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
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            styleURL={STYLE_URL}
            logoEnabled={false}
            attributionEnabled
            compassEnabled
            onDidFailLoadingMap={() =>
              setMsg('Xəritə yüklənmədi. İnterneti yoxla və ya oflayn xəritəni silib yenidən yüklə.')
            }
            onDidFinishLoadingMap={() => setMsg((m) => (m.startsWith('Xəritə yüklənmədi') ? '' : m))}
            onRegionWillChange={(e) => {
              if (e?.properties?.isUserInteraction) setFollow(false);
            }}
          >
            <Camera
              ref={camRef}
              defaultSettings={{
                centerCoordinate: pos || [49.867, 40.409],
                zoomLevel: 15,
                pitch: 60,
              }}
              followUserLocation={follow && !!pos}
              followUserMode="normal"
              followZoomLevel={15}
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
            <View style={st.rowL}>
              <ActivityIndicator color="#22d3ee" />
              <Text style={st.text}>  {label} yüklənir... {percent}%</Text>
            </View>
          ) : (
            <View>
              <View style={st.btnRow}>
                <TouchableOpacity style={st.dl} onPress={() => download('world')}>
                  <Ionicons name="earth-outline" size={18} color="#06202a" />
                  <Text style={st.dlText}>  Dünya</Text>
                </TouchableOpacity>
                <View style={{ width: 10 }} />
                <TouchableOpacity style={st.dl} onPress={() => download('region')}>
                  <Ionicons name="download-outline" size={18} color="#06202a" />
                  <Text style={st.dlText}>  Bu bölgə</Text>
                </TouchableOpacity>
              </View>
              {packCount > 0 && (
                <View style={[st.row, { marginTop: 10 }]}>
                  <View style={st.rowL}>
                    <Ionicons name="checkmark-circle" size={18} color="#34d399" />
                    <Text style={st.text}>  {packCount} oflayn xəritə hazırdır</Text>
                  </View>
                  <TouchableOpacity style={st.small} onPress={deleteAll}>
                    <View style={st.rowL}>
                      <Ionicons name="trash-outline" size={16} color="#fff" />
                      <Text style={st.smallText}> Hamısını sil</Text>
                    </View>
                  </TouchableOpacity>
                </View>
              )}
            </View>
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
  rowL: { flexDirection: 'row', alignItems: 'center' },
  btnRow: { flexDirection: 'row' },
  text: { color: '#e5e7eb', fontSize: 14 },
  msg: { color: '#9ca3af', fontSize: 12, marginTop: 8 },
  dl: {
    flex: 1, flexDirection: 'row', backgroundColor: '#22d3ee', borderRadius: 14,
    paddingVertical: 12, alignItems: 'center', justifyContent: 'center',
  },
  dlText: { color: '#06202a', fontWeight: '700', fontSize: 15 },
  small: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)' },
  smallText: { color: '#fff', fontSize: 13 },
});
             
