import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, Animated, Easing } from 'react-native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { C } from './styles';

const tile = {
  flex: 1,
  alignItems: 'center',
  paddingVertical: 20,
  borderRadius: 18,
  backgroundColor: 'rgba(255,255,255,0.06)',
};

export default function Hero({ listening, onVoice, onChat }) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const ms = listening ? 550 : 1500;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: listening ? 1.12 : 1.05,
          duration: ms,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: ms,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [listening]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}>
      <TouchableOpacity activeOpacity={0.8} onPress={onVoice}>
        <Animated.View
          style={{
            width: 170,
            height: 170,
            borderRadius: 85,
            borderWidth: 2,
            borderColor: listening ? '#FF4D4F' : C.accent,
            backgroundColor: 'rgba(53,214,245,0.10)',
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale: pulse }],
          }}
        >
          <MaterialCommunityIcons
            name={listening ? 'stop' : 'waveform'}
            size={64}
            color={listening ? '#FF4D4F' : C.accent}
          />
        </Animated.View>
      </TouchableOpacity>
      <Text style={{ color: '#fff', fontSize: 26, fontWeight: '700', marginTop: 30, textAlign: 'center' }}>
        {listening ? 'Dinləyirəm…' : 'Salam! Mən Aze AI-yam.'}
      </Text>
      <Text style={{ color: '#A9BCCB', fontSize: 17, marginTop: 8, textAlign: 'center' }}>
        {listening ? 'Bitirəndə yenidən toxun' : 'Sənə necə kömək edə bilərəm?'}
      </Text>
      <View style={{ flexDirection: 'row', width: '100%', gap: 12, marginTop: 30 }}>
        <TouchableOpacity style={tile} onPress={onChat}>
          <Ionicons name="chatbubble-outline" size={26} color={C.accent} />
          <Text style={{ color: '#fff', marginTop: 8, fontSize: 16 }}>Söhbət</Text>
        </TouchableOpacity>
        <TouchableOpacity style={tile} onPress={onVoice}>
          <Ionicons name="mic-outline" size={26} color={C.accent} />
          <Text style={{ color: '#fff', marginTop: 8, fontSize: 16 }}>Səsli əmr</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
      }
