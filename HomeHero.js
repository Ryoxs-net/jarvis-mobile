import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GREETINGS } from './personality';

const BARS = [18, 34, 54, 34, 18];
const CYAN = '#38D6F5';

// Boş söhbət ekranı: dairəvi səs düyməsi, salam və iki seçim
export default function HomeHero({ gender, micReady, onChat, onVoice }) {
  return (
    <View style={st.wrap}>
      <TouchableOpacity
        style={[st.circle, !micReady && st.off]}
        onPress={onVoice}
        disabled={!micReady}
        activeOpacity={0.8}
      >
        <View style={st.bars}>
          {BARS.map((h, i) => (
            <View key={i} style={[st.bar, { height: h }]} />
          ))}
        </View>
      </TouchableOpacity>

      <Text style={st.hello}>
        {GREETINGS[gender] || GREETINGS.male}
      </Text>
      <Text style={st.hello2}>Mən Aze AI-yam.</Text>
      <Text style={st.sub}>Sənə necə kömək edə bilərəm?</Text>

      <View style={st.row}>
        <TouchableOpacity style={st.card} onPress={onChat}>
          <Ionicons name="chatbubble-outline" size={26} color={CYAN} />
          <Text style={st.cardText}>Söhbət</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[st.card, !micReady && st.off]}
          onPress={onVoice}
          disabled={!micReady}
        >
          <Ionicons name="mic-outline" size={26} color={CYAN} />
          <Text style={st.cardText}>Səsli əmr</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 24, paddingHorizontal: 8 },
  circle: {
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1.5,
    borderColor: CYAN,
    backgroundColor: '#122E4F',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 26,
  },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bar: { width: 7, borderRadius: 4, backgroundColor: CYAN },
  hello: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  hello2: {
    color: '#fff',
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 2,
  },
  sub: { color: '#9DB4C6', fontSize: 16, marginTop: 12, marginBottom: 26 },
  row: { flexDirection: 'row', gap: 12, alignSelf: 'stretch' },
  card: {
    flex: 1,
    backgroundColor: '#13233F',
    borderRadius: 16,
    paddingVertical: 22,
    alignItems: 'center',
    gap: 10,
  },
  cardText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  off: { opacity: 0.45 },
});
          
