import React from 'react';
import { Modal, View, Text, TouchableOpacity, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C } from './styles';

export default function SettingsSheet({ visible, onClose, items }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}
        onPress={onClose}
      >
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: '#101A2E',
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            padding: 18,
            paddingBottom: 30,
          }}
        >
          <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700', marginBottom: 8 }}>Ayarlar</Text>
          {items.filter(Boolean).map((it) => (
            <TouchableOpacity
              key={it.label}
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14 }}
              onPress={() => {
                onClose();
                it.onPress();
              }}
            >
              <Ionicons name={it.icon} size={24} color={C.accent} />
              <Text style={{ color: '#fff', fontSize: 16, marginLeft: 14 }}>{it.label}</Text>
            </TouchableOpacity>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
            }
              
