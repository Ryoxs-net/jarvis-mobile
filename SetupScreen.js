import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { C, s } from './styles';

export default function SetupScreen({ stage, progress, errorText, onDownload }) {
  return (
    <View style={s.center}>
      <StatusBar style="light" />
      <Text style={s.title}>Aze AI</Text>
      {stage === 'checking' && <ActivityIndicator color={C.accent} />}
      {stage === 'needModel' && (
        <>
          <Text style={s.info}>
            Çatışmayan fayllar yüklənəcək (süni intellekt modeli təxminən 2.8 GB, səs tanıma modeli təxminən 180 MB). Əvvəl yüklədiklərin təkrar yüklənməz. Wi-Fi-a qoşul. Bundan sonra internet lazım olmayacaq.
          </Text>
          <TouchableOpacity style={s.btn} onPress={onDownload}>
            <Text style={s.btnText}>Modeli yüklə</Text>
          </TouchableOpacity>
        </>
      )}
      {stage === 'downloading' && (
        <>
          <Text style={s.info}>Yüklənir: %{Math.round(progress * 100)}</Text>
          <View style={s.barBg}>
            <View style={[s.barFill, { width: `${progress * 100}%` }]} />
          </View>
        </>
      )}
      {stage === 'loading' && (
        <>
          <ActivityIndicator color={C.accent} />
          <Text style={s.info}>Model yüklənir…</Text>
        </>
      )}
      {stage === 'error' && (
        <>
          <Text style={s.info}>{errorText}</Text>
          <TouchableOpacity style={s.btn} onPress={onDownload}>
            <Text style={s.btnText}>Yenidən yoxla</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}
