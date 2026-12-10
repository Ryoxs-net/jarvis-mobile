import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import MapLibreGL from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';

MapLibreGL.setAccessToken(null);

const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
const BAKU = [49.8671, 40.4093];

export default function MapScreen({ onClose }) {
  const cameraRef = useRef(null);
  const [is3D, setIs3D] = useState(true);
  const [coords, setCoords] = useState(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('İcazə lazımdır', 'Lokasiya icazəsi verin.');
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

  return (
    <View style={s.container}>
      <MapLibreGL.MapView
        style={StyleSheet.absoluteFill}
        mapStyle={DARK_STYLE}
        logoEnabled={false}
        attributionEnabled={false}
      >
        <MapLibreGL.Camera
          ref={cameraRef}
          defaultSettings={{ centerCoordinate: BAKU, zoomLevel: 15, pitch: 60 }}
        />
        <MapLibreGL.UserLocation visible showsUserHeadingIndicator />
      </MapLibreGL.MapView>

      <TouchableOpacity style={[s.round, { left: 16, top: 48 }]} onPress={onClose}>
        <Text style={s.rt}>✕</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[s.round, { right: 80, top: 48 }]} onPress={toggle3D}>
        <Text style={s.rt}>{is3D ? '3D' : '2D'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[s.round, { right: 16, top: 48 }]} onPress={goToMe}>
        <Text style={s.rt}>◎</Text>
      </TouchableOpacity>

      <View style={s.sheet}>
        <TextInput
          style={s.search}
          placeholder="Axtar"
          placeholderTextColor="#888"
          value={query}
          onChangeText={setQuery}
        />
        <View style={s.chips}>
          <Text style={s.chip}>🏠 Ev</Text>
          <Text style={s.chip}>💼 İş yeri</Text>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#14181f' },
  round: {
    position: 'absolute', width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#222428', alignItems: 'center', justifyContent: 'center', elevation: 4,
  },
  rt: { color: '#fff', fontSize: 16, fontWeight: '700' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#1d1f23',
    borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16,
  },
  search: { backgroundColor: '#2c2e33', color: '#fff', borderRadius: 14, paddingHorizontal: 16, height: 46 },
  chips: { flexDirection: 'row', gap: 10, marginTop: 12 },
  chip: {
    color: '#fff', backgroundColor: '#2c2e33',
