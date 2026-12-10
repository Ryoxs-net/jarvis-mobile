// MapScreen.js - Jarvis 3D xəritə (offline paketli)
// Kitabxana: @maplibre/maplibre-react-native ^10 (Expo SDK 52 ilə uyğun)
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  PermissionsAndroid,
  Platform,
  Modal,
} from 'react-native';
import * as MLmod from '@maplibre/maplibre-react-native';

const ML = MLmod.default || MLmod;
const { MapView, Camera, UserLocation } = ML;
const offline = ML.offlineManager || ML.OfflineManager;

// Pulsuz, açarsız vektor xəritə (3D binalar daxildir)
const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

// bounds: [[şimal-şərq lng, lat], [cənub-qərb lng, lat]]
const PACKS = [
  {
    name: 'aze-umumi',
    title: 'Azərbaycan (az detallı)',
    bounds: [[50.9, 41.95], [44.7, 38.3]],
    minZoom: 0,
    maxZoom: 10,
  },
  {
    name: 'baki-3d',
    title: 'Bakı (3D binalar)',
    bounds: [[50.25, 40.55], [49.55, 40.2]],
    minZoom: 11,
    maxZoom: 15,
  },
];

// App.js: <MapScreen visible={showMap} onClose={...} />
export default function MapScreen({ visible, onClose }) {
  if (!visible) return null;
  return (
    <Modal
      visible
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <MapInner onClose={onClose} />
    </Modal>
  );
}

function MapInner({ onClose }) {
  const cameraRef = useRef(null);
  const [is3D, setIs3D] = useState(true);
  const [follow, setFollow] = useState(false);
  const [downloaded, setDownloaded] = useState({}); // name -> true
  const [progress, setProgress] = useState({}); // name -> 0..100
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      if (Platform.OS === 'android') {
        try {
          await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
          );
        } catch (e) {}
      }
      try {
        offline.setTileCountLimit(200000);
        const packs = await offline.getPacks();
        const d = {};
        (packs || []).forEach((p) => {
          const n = p?.name || p?.metadata?.name;
          if (n) d[n] = true;
        });
        setDownloaded(d);
      } catch (e) {
        setMsg('Offline paketləri oxumaq olmadı: ' + String(e?.message || e));
      }
    })();
  }, []);

  const downloadPack = async (pack) => {
    setMsg('');
    try {
      setProgress((p) => ({ ...p, [pack.name]: 0 }));
      await offline.createPack(
        {
          name: pack.name,
          styleURL: STYLE_URL,
          minZoom: pack.minZoom,
          maxZoom: pack.maxZoom,
          bounds: pack.bounds,
        },
        (region, status) => {
          const pct = Math.round(status?.percentage || 0);
          setProgress((p) => ({ ...p, [pack.name]: pct }));
          if (pct >= 100) {
            setDownloaded((d) => ({ ...d, [pack.name]: true }));
          }
        },
        (region, err) => {
          setMsg('Yükləmə xətası: ' + String(err?.message || err));
        }
      );
    } catch (e) {
      setMsg('Yükləmə xətası: ' + String(e?.message || e));
    }
  };

  const deletePack = async (pack) => {
    try {
      await offline.deletePack(pack.name);
      setDownloaded((d) => {
        const n = { ...d };
        delete n[pack.name];
        return n;
      });
      setProgress((p) => ({ ...p, [pack.name]: undefined }));
    } catch (e) {
      setMsg('Silmək olmadı: ' + String(e?.message || e));
    }
  };

  return (
    <View style={s.root}>
      <MapView
        style={s.map}
        styleURL={STYLE_URL}
        logoEnabled={false}
        attributionEnabled={true}
        compassEnabled={true}
        pitchEnabled={true}
        rotateEnabled={true}
      >
        <Camera
          ref={cameraRef}
          zoomLevel={follow ? 16 : 11}
          pitch={is3D ? 60 : 0}
          centerCoordinate={follow ? undefined : [49.8671, 40.4093]}
          followUserLocation={follow}
          followUserMode="normal"
          followZoomLevel={16}
          followPitch={is3D ? 60 : 0}
          animationDuration={800}
        />
        <UserLocation visible={true} showsUserHeadingIndicator={true} />
      </MapView>

      {/* Üst panel */}
      <View style={s.top}>
        <TouchableOpacity style={s.chip} onPress={onClose}>
          <Text style={s.chipText}>← Geri</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.chip} onPress={() => setIs3D((v) => !v)}>
          <Text style={s.chipText}>{is3D ? '3D açıq' : '3D bağlı'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.chip, follow && s.chipOn]}
          onPress={() => setFollow((v) => !v)}
        >
          <Text style={s.chipText}>{follow ? 'Məni izlə ✓' : 'Mənim yerim'}</Text>
        </TouchableOpacity>
      </View>

      {/* Alt panel: offline paketlər */}
      <View style={s.bottom}>
        <Text style={s.title}>Offline xəritələr</Text>
        {PACKS.map((p) => {
          const pct = progress[p.name];
          const done = downloaded[p.name];
          return (
            <View key={p.name} style={s.row}>
              <Text style={s.rowText}>{p.title}</Text>
              {done ? (
                <TouchableOpacity onPress={() => deletePack(p)}>
                  <Text style={s.ok}>Yüklənib ✓ (sil)</Text>
                </TouchableOpacity>
              ) : pct !== undefined ? (
                <Text style={s.pct}>{pct}%</Text>
              ) : (
                <TouchableOpacity style={s.btn} onPress={() => downloadPack(p)}>
                  <Text style={s.btnText}>Yüklə</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
        {!!msg && <Text style={s.err}>{msg}</Text>}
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
    top: 48,
    left: 12,
    right: 12,
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    backgroundColor: 'rgba(10,20,36,0.88)',
    borderColor: CYAN,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  chipOn: { backgroundColor: 'rgba(34,211,238,0.25)' },
  chipText: { color: '#e6faff', fontSize: 14 },
  bottom: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 24,
    backgroundColor: 'rgba(10,20,36,0.92)',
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
  btn: {
    backgroundColor: CYAN,
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  btnText: { color: NAVY, fontSize: 14 },
  ok: { color: '#4ade80', fontSize: 13 },
  pct: { color: CYAN, fontSize: 14 },
  err: { color: '#f87171', marginTop: 8, fontSize: 12 },
});
            
