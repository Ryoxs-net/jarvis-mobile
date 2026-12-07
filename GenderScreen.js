import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, s } from './styles';

const tile = {
  flex: 1,
  alignItems: 'center',
  paddingVertical: 24,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: C.accent,
};

export default function GenderScreen({ onPick }) {
  return (
    <View style={s.center}>
      <Text style={s.title}>Aze AI</Text>
      <Text style={s.info}>Özünü necə təqdim edirsən? Bu, danışıq tərzimi dəyişəcək.</Text>
      <View style={{ flexDirection: 'row', width: '100%', gap: 12, marginTop: 8 }}>
        <TouchableOpacity style={tile} onPress={() => onPick('oglan')}>
          <Ionicons name="man-outline" size={34} color={C.accent} />
          <Text style={{ color: '#fff', marginTop: 8, fontSize: 16 }}>Oğlan</Text>
        </TouchableOpacity>
        <TouchableOpacity style={tile} onPress={() => onPick('qiz')}>
          <Ionicons name="woman-outline" size={34} color={C.accent} />
          <Text style={{ color: '#fff', marginTop: 8, fontSize: 16 }}>Qız</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
  }
