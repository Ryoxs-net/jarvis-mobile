import React, { useEffect, useRef } from 'react';
import { View, Platform, Animated, Easing } from 'react-native';

export const C = {
  bg: '#070D1B',
  panel: '#0B1427',
  card: '#172440',
  orb: '#102B49',
  cyan: '#57E7F2',
  blue: '#168BFF',
  text: '#F4F7FF',
  muted: '#A5B3CC',
  line: '#243653',
};

export const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' });
export const DRAWER_W = 300;

// ---------- Animasiyalı səs kürəsi ----------
export function VoiceOrb({ size = 150, active = false }) {
  const rings = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const bars = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0.3))).current;
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anims = [];
    const ringDur = active ? 1500 : 2700;
    rings.forEach((v, i) => {
      v.setValue(0);
      const a = Animated.sequence([
        Animated.delay((ringDur / 3) * i),
        Animated.loop(
          Animated.timing(v, {
            toValue: 1, duration: ringDur,
            easing: Easing.out(Easing.quad), useNativeDriver: true,
          })
        ),
      ]);
      a.start();
      anims.push(a);
    });
    const base = [420, 560, 380, 620, 480];
    bars.forEach((v, i) => {
      const d = active ? base[i] * 0.55 : base[i];
      const a = Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.25, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      );
      a.start();
      anims.push(a);
    });
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: active ? 700 : 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: active ? 700 : 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    b.start();
    anims.push(b);
    return () => anims.forEach((a) => a.stop());
  }, [active]);

  return (
    <View style={{ width: size, height: size, marginVertical: size * 0.45, alignItems: 'center', justifyContent: 'center' }}>
      {rings.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', width: size, height: size, borderRadius: size / 2,
            borderWidth: 1.5, borderColor: C.cyan,
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
          }}
        />
      ))}
      <Animated.View
        style={{
          width: size, height: size, borderRadius: size / 2, backgroundColor: C.orb,
          borderWidth: 1.5, borderColor: C.cyan, alignItems: 'center', justifyContent: 'center',
          flexDirection: 'row',
          transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
        }}
      >
        {bars.map((v, i) => (
          <Animated.View
            key={i}
            style={{
              width: size * 0.045, height: size * 0.36, borderRadius: size * 0.025,
              marginHorizontal: size * 0.022, backgroundColor: C.cyan,
              transform: [{ scaleY: v }],
            }}
          />
        ))}
      </Animated.View>
    </View>
  );
}

// ---------- Yumşaq görünmə ----------
export function FadeIn({ children, delay = 0, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 520, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View
      style={[style, {
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
      }]}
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
      style={[style, {
        opacity: v,
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
      }]}
    >
      {children}
    </Animated.View>
  );
}

      
