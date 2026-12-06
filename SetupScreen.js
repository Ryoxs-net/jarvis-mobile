import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { C, s } from './styles';

export default function SetupScreen({ stage, progress, errorText, onDownload }) {
  return (
    <View style={s.center}>
      <StatusBar style="light" />
      <Text style={s.title}>Jarvis Mobile</Text>
      {stage === 'checking' && <ActivityIndicator color={C.accent} />}
      {stage === 'needModel' && (
        <>
          <Text style={s.info}>
            Eksik dosyalar indirilecek (yapay zekâ modeli yaklaşık 2.8 GB, ses tanıma modeli yaklaşık 180 MB). Önceden indirdiklerin tekrar inmez. Wi-Fi'a bağlan. Bundan sonra internet gerekmez.
          </Text>
          <TouchableOpacity style={s.btn} onPress={onDownload}>
            <Text style={s.btnText}>Modeli indir</Text>
          </TouchableOpacity>
        </>
      )}
      {stage === 'downloading' && (
        <>
          <Text style={s.info}>İndiriliyor: %{Math.round(progress * 100)}</Text>
          <View style={s.barBg}>
            <View style={[s.barFill, { width: `${progress * 100}%` }]} />
          </View>
        </>
      )}
      {stage === 'loading' && (
        <>
          <ActivityIndicator color={C.accent} />
          <Text style={s.info}>Model yükleniyor…</Text>
        </>
      )}
      {stage === 'error' && (
        <>
          <Text style={s.info}>{errorText}</Text>
          <TouchableOpacity style={s.btn} onPress={onDownload}>
            <Text style={s.btnText}>Tekrar dene</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}
