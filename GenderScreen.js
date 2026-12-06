import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { INTRO_MESSAGE } from './personality';

// İstifadə: <GenderScreen onSelect={(gender) => ...} />
// gender = 'male' | 'female'
export default function GenderScreen({ onSelect }) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>🤖 Aze AI</Text>
      <Text style={styles.subtitle}>Öz xarakterini seç</Text>

      <View style={styles.row}>
        <TouchableOpacity
          style={[styles.card, styles.male]}
          onPress={() => onSelect('male')}
        >
          <Text style={styles.cardTitle}>Oğlan</Text>
          <Text style={styles.cardSub}>Zarafatcıl üslub</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, styles.female]}
          onPress={() => onSelect('female')}
        >
          <Text style={styles.cardTitle}>Qız</Text>
          <Text style={styles.cardSub}>Zarafatcıl üslub</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.footer}>{INTRO_MESSAGE}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: { color: '#fff', fontSize: 32, fontWeight: 'bold', marginBottom: 8 },
  subtitle: { color: '#ccc', fontSize: 18, marginBottom: 28 },
  row: { flexDirection: 'row', gap: 14 },
  card: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 28,
    alignItems: 'center',
  },
  male: { backgroundColor: '#17324d' },
  female: { backgroundColor: '#4a2547' },
  cardTitle: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  cardSub: { color: '#9fd', fontSize: 14, marginTop: 6 },
  footer: { color: '#888', fontSize: 14, marginTop: 36, textAlign: 'center' },
});
         
