
import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  StatusBar,
} from 'react-native';

export default function SplashScreen({ onFinish }) {
  const scale = useRef(new Animated.Value(0.5)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0.3)).current;
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 45,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(progress, {
        toValue: 1,
        duration: 2400,
        useNativeDriver: false,
      }),
    ]).start();

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(glow, {
          toValue: 0.3,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );

    pulse.start();

    const timer = setTimeout(() => {
      pulse.stop();
      if (onFinish) onFinish();
    }, 2800);

    return () => {
      clearTimeout(timer);
      pulse.stop();
    };
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar
        backgroundColor="#070B16"
        barStyle="light-content"
      />

      <Animated.View
        style={[
          styles.logoCircle,
          {
            opacity,
            transform: [{ scale }],
          },
        ]}
      >
        <Animated.View
          style={[styles.glow, { opacity: glow }]}
        />
        <Text style={styles.logo}>AZ</Text>
      </Animated.View>

      <Animated.Text
        style={[styles.title, { opacity }]}
      >
        Aze AI
      </Animated.Text>

      <Animated.Text
        style={[styles.subtitle, { opacity }]}
      >
        Sənin ağıllı köməkçin
      </Animated.Text>

      <View style={styles.track}>
        <Animated.View
          style={[
            styles.progress,
            {
              width: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>

      <Text style={styles.footer}>
        AZƏRBAYCAN DİLİNDƏ SÜNİ İNTELLEKT
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#070B16',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logoCircle: {
    width: 124,
    height: 124,
    borderRadius: 62,
    borderWidth: 2,
    borderColor: '#38BDF8',
    backgroundColor: '#10213A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 26,
    elevation: 12,
  },
  glow: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: '#0EA5E9',
  },
  logo: {
    color: '#FFFFFF',
    fontSize: 39,
    fontWeight: '900',
    letterSpacing: 3,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: 1,
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 16,
    marginTop: 10,
  },
  track: {
    width: 180,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#1E293B',
    overflow: 'hidden',
    marginTop: 44,
  },
  progress: {
    height: 4,
    backgroundColor: '#38BDF8',
    borderRadius: 4,
  },
  footer: {
    position: 'absolute',
    bottom: 38,
    color: '#64748B',
    fontSize: 9,
    letterSpacing: 2,
    textAlign: 'center',
  },
});
            
