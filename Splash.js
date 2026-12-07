import React, { useEffect, useRef } from 'react';
import { StyleSheet, Animated, Easing, Dimensions } from 'react-native';
import { C, s } from './styles';

export default function Splash({ onDone }) {
  const { width, height } = Dimensions.get('window');
  const size = Math.hypot(width, height) * 2;
  const scale = useRef(new Animated.Value(0.02)).current;
  const ringScale = useRef(new Animated.Value(0.4)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(textOpacity, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(ringScale, {
          toValue: 1,
          duration: 700,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(350),
      Animated.parallel([
        Animated.timing(scale, {
          toValue: 1,
          duration: 900,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(textOpacity, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]),
      Animated.timing(fade, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start(() => onDone());
  }, []);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, s.splash, { opacity: fade }]}>
      <Animated.View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: C.bg,
          transform: [{ scale }],
        }}
      />
      <Animated.View style={[s.ring, { opacity: textOpacity, transform: [{ scale: ringScale }] }]} />
      <Animated.Text style={[s.splashText, { opacity: textOpacity }]}>AZE AI</Animated.Text>
    </Animated.View>
  );
      }
