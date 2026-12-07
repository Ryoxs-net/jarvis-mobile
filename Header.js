import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { C } from './styles';

export default function Header({ onSettings }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6 }}>
      <View
        style={{
          width: 54,
          height: 54,
          borderRadius: 16,
          backgroundColor: 'rgba(53,214,245,0.12)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialCommunityIcons name="brain" size={32} color={C.accent} />
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ color: '#fff', fontSize: 24, fontWeight: '700' }}>Aze AI</Text>
        <Text style={{ color: '#8FA6B8', fontSize: 13 }}>Azərbaycan dilində süni intellekt</Text>
      </View>
      <TouchableOpacity onPress={onSettings} style={{ padding: 8 }}>
        <Ionicons name="settings-outline" size={26} color={C.accent} />
      </TouchableOpacity>
    </View>
  );
        }
