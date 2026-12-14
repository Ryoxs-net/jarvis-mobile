// MapSearch.js — Aze Ai / jarvis-mobile
// Alt axtarış paneli: yazdıqca təkliflər, yerə toxunanda xəritə ora gedir,
// "Marşrut" düyməsi ilə piyada / velosiped / maşın marşrutu qurulur.

import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { searchPlaces, getRoute, fmtDur, fmtDist } from './mapApi';

const MODES = [
  { key: 'foot', icon: 'walk', name: 'Piyada', color: '#60a5fa', dash: true },
  { key: 'bike', icon: 'bicycle', name: 'Velosiped', color: '#fbbf24', dash: false },
  { key: 'car', icon: 'car', name: 'Maşın', color: '#2ee6a6', dash: false },
];

function boundsOf(coords) {
  let minX = 180;
  let minY = 90;
  let maxX = -180;
  let maxY = -90;
  coords.forEach(([x, y]) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  });
  return { ne: [maxX, maxY], sw: [minX, minY] };
}

export default function MapSearch({ cameraRef, getStart, onOverlay }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  const [place, setPlace] = useState(null);
  const [routes, setRoutes] = useState(null);
  const [mode, setMode] = useState('car');
  const [routing, setRouting] = useState(false);
  const timer = useRef(null);
  const seq = useRef(0);
  const skip = useRef(false);

  // yazdıqca axtar (400 ms gözləyir)
  useEffect(() => {
    if (skip.current) {
      skip.current = false;
      return undefined;
    }
    if (timer.current) clearTimeout(timer.current);
    const text = q.trim();
    if (text.length < 2) {
      setResults([]);
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    timer.current = setTimeout(async () => {
      seq.current += 1;
      const my = seq.current;
      try {
        const r = await searchPlaces(text);
        if (my === seq.current) setResults(r);
      } catch (e) {
        if (my === seq.current) setResults([]);
      } finally {
        if (my === seq.current) setLoading(false);
      }
    }, 400);
    return () => clearTimeout(timer.current);
  }, [q]);

  const pick = (r) => {
    skip.current = true;
    setQ(r.title);
    setResults([]);
    setFocused(false);
    Keyboard.dismiss();
    setPlace(r);
    setRoutes(null);
    onOverlay({ place: r.coord, route: null });
    if (cameraRef.current) {
      cameraRef.current.setCamera({
        centerCoordinate: r.coord,
        zoomLevel: 16.5,
        animationDuration: 900,
      });
    }
  };

  const showRoute = (m, all, pl) => {
    const r = all[m];
    const meta = MODES.find((x) => x.key === m);
    if (!r) return;
    onOverlay({ place: (pl || place).coord, route: r.coords, color: meta.color, dash: meta.dash });
    const b = boundsOf(r.coords);
    if (cameraRef.current) {
      cameraRef.current.fitBounds(b.ne, b.sw, [110, 50, 330, 50], 900);
    }
  };

  const startRoute = async () => {
    if (!place || routing) return;
    setRouting(true);
    try {
      const from = await getStart();
      if (!from) return;
      const res = await Promise.all(
        MODES.map((m) => getRoute(m.key, from, place.coord).catch(() => null))
      );
      const all = { foot: res[0], bike: res[1], car: res[2] };
      if (!all.foot && !all.bike && !all.car) {
        Alert.alert('Marşrut tapılmadı', 'İnternetə baxıb yenidən yoxla.');
        return;
      }
      const first = all.car ? 'car' : all.bike ? 'bike' : 'foot';
      setRoutes(all);
      setMode(first);
      showRoute(first, all, place);
    } finally {
      setRouting(false);
    }
  };

  const chooseMode = (m) => {
    if (!routes || !routes[m]) return;
    setMode(m);
    showRoute(m, routes, place);
  };

  const closeAll = () => {
    skip.current = true;
    setQ('');
    setResults([]);
    setPlace(null);
    setRoutes(null);
    onOverlay({ place: null, route: null });
    Keyboard.dismiss();
  };

  const busInfo = () =>
    Alert.alert(
      'Avtobus marşrutu',
      'Avtobus və metro marşrutu üçün Bakı nəqliyyat cədvəlinin (marşrut və dayanacaq) data faylı lazımdır. Hələlik piyada, velosiped və maşın var.'
    );

  const cur = routes && routes[mode];

  return (
    <View style={st.wrap} pointerEvents="box-none">
      {/* axtarış təklifləri */}
      {focused && results.length > 0 && !place ? (
        <View style={st.card}>
          <ScrollView style={{ maxHeight: 280 }} keyboardShouldPersistTaps="handled">
            {results.map((r) => (
              <TouchableOpacity key={r.id} style={st.item} onPress={() => pick(r)}>
                <Ionicons name="location-outline" size={18} color="#94a3b8" style={{ marginRight: 10 }} />
                <View style={{ flex: 1 }}>
                  <Text style={st.title} numberOfLines={1}>
                    {r.title}
                  </Text>
                  {r.sub ? (
                    <Text style={st.sub} numberOfLines={1}>
                      {r.sub}
                    </Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* seçilmiş yer kartı */}
      {place && !routes ? (
        <View style={st.card}>
          <View style={st.placeRow}>
            <View style={{ flex: 1 }}>
              <Text style={st.title} numberOfLines={2}>
                {place.title}
              </Text>
              {place.sub ? (
                <Text style={st.sub} numberOfLines={2}>
                  {place.sub}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={closeAll} hitSlop={10}>
              <Ionicons name="close" size={20} color="#94a3b8" style={{ paddingHorizontal: 4 }} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={st.routeBtn} onPress={startRoute} disabled={routing}>
            {routing ? (
              <ActivityIndicator color="#06281f" />
            ) : (
              <Text style={st.routeTxt}>Marşrut qur</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : null}

      {/* marşrut kartı */}
      {place && routes ? (
        <View style={st.card}>
          <View style={st.placeRow}>
            <View style={{ flex: 1 }}>
              <Text style={st.title} numberOfLines={1}>
                {place.title}
              </Text>
              {cur ? (
                <Text style={st.sum}>
                  {fmtDur(cur.duration)} · {fmtDist(cur.distance)}
                </Text>
              ) : (
                <Text style={st.sub}>Bu üsulla marşrut yoxdur</Text>
              )}
            </View>
            <TouchableOpacity onPress={closeAll} hitSlop={10}>
              <Ionicons name="close" size={20} color="#94a3b8" style={{ paddingHorizontal: 4 }} />
            </TouchableOpacity>
          </View>
          <View style={st.chips}>
            {MODES.map((m) => {
              const r = routes[m.key];
              const on = mode === m.key;
              return (
                <TouchableOpacity
                  key={m.key}
                  style={[st.chip, on && st.chipOn, !r && { opacity: 0.4 }]}
                  onPress={() => chooseMode(m.key)}
                  disabled={!r}
                >
                  <Ionicons name={m.icon} size={18} color="#e5e7eb" />
                  <Text style={[st.chipTxt, on && st.chipTxtOn]}>{r ? fmtDur(r.duration) : '—'}</Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity style={[st.chip, { opacity: 0.55 }]} onPress={busInfo}>
              <Ionicons name="bus-outline" size={18} color="#e5e7eb" />
              <Text style={st.chipTxt}>Avtobus</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* axtarış sətri */}
      <View style={st.bar}>
        <Ionicons name="search" size={18} color="#94a3b8" style={{ marginRight: 8 }} />
        <TextInput
          value={q}
          onChangeText={(t) => {
            setQ(t);
            if (place) {
              setPlace(null);
              setRoutes(null);
              onOverlay({ place: null, route: null });
            }
          }}
          onFocus={() => setFocused(true)}
          onSubmitEditing={() => results[0] && pick(results[0])}
          placeholder="Yer, ünvan və ya ad axtar"
          placeholderTextColor="#64748b"
          style={st.input}
          returnKeyType="search"
          autoCorrect={false}
        />
        {loading ? <ActivityIndicator color="#2ee6a6" style={{ marginRight: 6 }} /> : null}
        {q.length > 0 ? (
          <TouchableOpacity onPress={closeAll} hitSlop={10}>
            <Ionicons name="close" size={20} color="#94a3b8" style={{ paddingHorizontal: 4 }} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, bottom: 28 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(17,24,39,0.96)',
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  lens: { fontSize: 16, marginRight: 8 },
  input: { flex: 1, color: '#f1f5f9', fontSize: 15, paddingVertical: 10 },
  x: { color: '#94a3b8', fontSize: 18, paddingHorizontal: 6 },
  card: {
    backgroundColor: 'rgba(15,21,35,0.97)',
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#26324a',
  },
  pin: { fontSize: 18, marginRight: 10 },
  title: { color: '#f1f5f9', fontSize: 15, fontWeight: '700' },
  sub: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  sum: { color: '#2ee6a6', fontSize: 14, fontWeight: '700', marginTop: 2 },
  placeRow: { flexDirection: 'row', alignItems: 'flex-start' },
  routeBtn: {
    backgroundColor: '#2ee6a6',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  routeTxt: { color: '#06281f', fontWeight: '800', fontSize: 15 },
  chips: { flexDirection: 'row', marginTop: 10 },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#1b2538',
    marginRight: 6,
  },
  chipOn: { backgroundColor: '#12665a' },
  chipIcon: { fontSize: 18 },
  chipTxt: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  chipTxtOn: { color: '#fff', fontWeight: '700' },
});

  
