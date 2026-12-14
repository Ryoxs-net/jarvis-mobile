import React, { useEffect, useRef } from 'react';
import { View, Animated, Easing, Dimensions } from 'react-native';

export const C = {
  bg: '#060A12',
  card: '#0A101C',
  text: '#EAF0FA',
  muted: '#8A94AB',
  cyan: '#7C6BFF',
  teal: '#34D6C0',
  line: 'rgba(255,255,255,0.08)',
  glass: 'rgba(255,255,255,0.06)',
  glassBorder: 'rgba(255,255,255,0.12)',
};

export const DRAWER_W = Math.min(Dimensions.get('window').width * 0.82, 340);

export function VoiceOrb({ size = 120, active }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const d = active ? 600 : 1800;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(p, { toValue: 1, duration: d, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(p, { toValue: 0, duration: d, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active]);
  const scale = p.interpolate({ inputRange: [0, 1], outputRange: [1, active ? 1.14 : 1.05] });
  const r = size / 2;
  return (
    <Animated.View
      style={{ width: size, height: size, borderRadius: r, overflow: 'hidden', backgroundColor: '#8B7CFF', transform: [{ scale }] }}
    >
      <View style={{ position: 'absolute', left: size * 0.28, top: size * 0.34, width: size * 0.8, height: size * 0.7, borderRadius: size * 0.4, backgroundColor: '#E879F9', opacity: 0.75 }} />
      <View style={{ position: 'absolute', left: -size * 0.1, top: -size * 0.1, width: size * 0.65, height: size * 0.65, borderRadius: size * 0.33, backgroundColor: '#7DD3FC', opacity: 0.6 }} />
      <View style={{ position: 'absolute', left: size * 0.2, top: size * 0.14, width: size * 0.3, height: size * 0.18, borderRadius: size * 0.1, backgroundColor: '#fff', opacity: 0.45 }} />
    </Animated.View>
  );
}

export function FadeIn({ children, delay = 0, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 500, delay, useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

export function Pop({ children, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

function Glow({ size, color, drift, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: drift, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: drift, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    l.start();
    return () => l.stop();
  }, []);
  const rings = [1, 0.82, 0.64, 0.46, 0.3];
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute', width: size, height: size, alignItems: 'center', justifyContent: 'center',
          transform: [
            { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-20, 20] }) },
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, -10] }) },
          ],
        },
        style,
      ]}
    >
      {rings.map((k, i) => (
        <View
          key={i}
          style={{ position: 'absolute', width: size * k, height: size * k, borderRadius: (size * k) / 2, backgroundColor: color, opacity: 0.1 }}
        />
      ))}
    </Animated.View>
  );
}

export function Aurora() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
      <Glow size={380} color="#5EEAD4" drift={7000} style={{ top: -120, left: -140 }} />
      <Glow size={360} color="#A78BFA" drift={9000} style={{ top: 220, right: -160 }} />
      <Glow size={320} color="#F9A8D4" drift={8000} style={{ bottom: -100, left: -60 }} />
    </View>
  );
                                             }

