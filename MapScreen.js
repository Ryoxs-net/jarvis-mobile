// MapScreen.js — Aze Ai / jarvis-mobile
// Paketlər artıq var: @maplibre/maplibre-react-native, expo-location
// Qaranlıq 3D xəritə + oflayn yükləmə (Dünya / Bu bölgə / Hamısını sil)

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
} from 'react-native';
import MapLibreGL from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';

MapLibreGL.setAccessToken(null);
MapLibreGL.setConnected(true); // internet var, oflayn rejimə keçməsin

// Boş bej xəritənin səbəbi çox vaxt köhnə stil/pack-dır.
// Pulsuz qaranlıq vektor stil:
const STYLE_URL =
  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

const BAKU = [49.8671, 40.4093]; // [lng, lat]
const PACK_WORLD = 'aze-world';
const PACK_REGION = 'aze-region';

// App.js bunu <MapScreen visible={showMap} onClose={...} /> kimi çağırır
export default function MapScreen({ visible, onClose }) {
  if (!visible) return null;
  return <MapInner onClose={onClose} />;
}

function MapInner({ onClose }) {
  const mapRef = useRef(null);
  const cameraRef = useRef(null);
  const [is3D, setIs3D] = useState(true);
  const [coords, setCoords] = useState(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [packCount, setPackCount] = useState(0);

  const refreshPacks = async () => {
    try {
      const packs = await MapLibreGL.offlineManager.getPacks();
      setPackCount(packs ? packs.length : 0);
    } catch (e) {
      setPackCount(0);
    }
  };

  useEffect(() => {
    refreshPacks();
    (async () => {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (perm !== 'granted') {
        Alert.alert('İcazə lazımdır', 'Xəritə üçün lokasiya icazəsi verin.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      const c = [pos.coords.longitude, pos.coords.latitude];
      setCoords(c);
      cameraRef.current?.setCamera({
        centerCoordinate: c,
        zoomLevel: 17,
        pitch: 60,
        animationDuration: 1000,
      });
    })();
  }, []);

  const goToMe = () => {
    if (!coords) return;
    cameraRef.current?.setCamera({
      centerCoordinate: coords,
      zoomLevel: 17,
      pitch: is3D ? 60 : 0,
      animationDuration: 600,
    });
  };

  const toggle3D = () => {
    const next = !is3D;
    setIs3D(next);
    cameraRef.current?.setCamera({ pitch: next ? 60 : 0, animationDuration: 500 });
  };

  const downloadPack = async (name, bounds, minZoom, maxZoom) => {
    try {
      try {
        await MapLibreGL.offlineManager.deletePack(name); // köhnə/xarab pack varsa sil
      } catch (e) {}
      setStatus('Yüklənir… 0%');
      await MapLibreGL.offlineManager.createPack(
        { name, styleURL: STYLE_URL, bounds, minZoom, maxZoom },
        (pack, st) => {
          const p = Math.round(st.percentage || 0);
          setStatus(p >= 100 ? '' : `Yüklənir… ${p}%`);
          if (p >= 100) refreshPacks();
        },
        (pack, err) => {
          setStatus('');
          Alert.alert('Xəta', String(err?.message || err));
        }
      );
    } catch (e) {
      setStatus('');
      Alert.alert('Xəta', String(e?.message || e));
    }
  };

  const downloadWorld = () =>
    downloadPack(PACK_WORLD, [[180, 85], [-180, -85]], 0, 4);

  const downloadRegion = async () => {
    const b = await mapRef.current?.getVisibleBounds(); // [[neLng,neLat],[swLng,swLat]]
    if (!b) return;
    downloadPack(PACK_REGION, b, 10, 15);
  };

  const deleteAll = async () => {
    try {
      const packs = (await MapLibreGL.offlineManager.getPacks()) || [];
      for (const p of packs) {
        await MapLibreGL.offlineManager.deletePack(p.name);
      }
      await refreshPacks();
      Alert.alert('Hazır', 'Bütün oflayn xəritələr silindi.');
    } catch (e) {
      Alert.alert('Xəta', String(e?.message || e));
    }
  };

  return (
    <Modal
      visible
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
    <View style={styles.container}>
      <MapLibreGL.MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        mapStyle={STYLE_URL}
        logoEnabled={false}
        attributionEnabled={false}
        onDidFinishLoadingMap={() => {
          cameraRef.current?.setCamera({
            centerCoordinate: coords || BAKU,
            zoomLevel: 17,
            pitch: 60,
            animationDuration: 800,
          });
        }}
        onDidFailLoadingMap={() =>
          setStatus('Xəritə yüklənmədi (internet/stil xətası)')
        }
      >
        <MapLibreGL.Camera
          ref={cameraRef}
          defaultSettings={{ centerCoordinate: BAKU, zoomLevel: 15, pitch: 60 }}
        />

        {/* 3D binalar (CARTO stilindəki "carto" mənbəyi) */}
        <MapLibreGL.FillExtrusionLayer
          id="aze-3d-buildings"
          sourceID="carto"
          sourceLayerID="building"
          minZoomLevel={14}
          style={{
            fillExtrusionColor: '#2b3340',
            fillExtrusionOpacity: 0.9,
            fillExtrusionHeight: ['coalesce', ['get', 'render_height'], 12],
            fillExtrusionBase: ['coalesce', ['get', 'render_min_height'], 0],
          }}
        />

        <MapLibreGL.UserLocation visible showsUserHeadingIndicator />
      </MapLibreGL.MapView>

      {/* Yuxarı düymələr */}
      <TouchableOpacity style={[styles.round, { left: 16, top: 48 }]} onPress={onClose}>
        <Text style={styles.roundText}>✕</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.round, { right: 80, top: 48 }]} onPress={toggle3D}>
        <Text style={styles.roundText}>{is3D ? '3D' : '2D'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.round, { right: 16, top: 48 }]} onPress={goToMe}>
        <Text style={styles.roundText}>◎</Text>
      </TouchableOpacity>

      {/* Aşağı panel */}
      <View style={styles.sheet}>
        <TextInput
          style={styles.search}
          placeholder="Axtar"
          placeholderTextColor="#888"
          value={query}
          onChangeText={setQuery}
        />

        <View style={styles.row}>
          <TouchableOpacity style={styles.cyan} onPress={downloadWorld}>
            <Text style={styles.cyanText}>🌍 Dünya</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cyan} onPress={downloadRegion}>
            <Text style={styles.cyanText}>⬇ Bu bölgə</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.row, { alignItems: 'center', marginTop: 10 }]}>
          <Text style={styles.info}>
            {status ||
              (packCount > 0
                ? `✅ ${packCount} oflayn xəritə hazırdır`
                : 'Oflayn xəritə yoxdur')}
          </Text>
          {packCount > 0 && (
            <TouchableOpacity style={styles.del} onPress={deleteAll}>
              <Text style={styles.delText}>🗑 Hamısını sil</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#14181f' },
  round: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#222428',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  roundText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#1d1f23',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    paddingBottom: 28,
  },
  search: {
    backgroundColor: '#2c2e33',
    color: '#fff',
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 46,
    marginBottom: 12,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  cyan: {
    flex: 1,
    backgroundColor: '#22d3ee',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cyanText: { color: '#001018', fontWeight: '700', fontSize: 16 },
  info: { color: '#ddd', flex: 1 },
  del: {
    backgroundColor: '#2c2e33',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  delText: { color: '#fff', fontWeight: '600' },
});
              
