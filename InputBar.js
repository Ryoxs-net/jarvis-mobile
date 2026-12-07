import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C } from './styles';

export default function InputBar({
  pendingImage, onClearImage, listening, transcribing, vision, micReady,
  onPickImage, onMic, input, onChangeInput, busy, canSend, onSend, onStop, inputRef,
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ paddingHorizontal: 12, paddingTop: 6, paddingBottom: 12 }}>
      {pendingImage ? (
        <View style={{ marginBottom: 8, alignSelf: 'flex-start' }}>
          <Image source={{ uri: pendingImage.uri }} style={{ width: 64, height: 64, borderRadius: 12 }} />
          <TouchableOpacity
            onPress={onClearImage}
            style={{
              position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11,
              backgroundColor: '#000', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Ionicons name="close" size={14} color="#fff" />
          </TouchableOpacity>
        </View>
      ) : null}
      {listening || transcribing ? (
        <Text style={{ color: C.accent, marginBottom: 6, marginLeft: 6 }}>
          {listening ? 'Dinləyirəm… bitirəndə dur düyməsinə toxun' : 'Nə dediyini başa düşürəm…'}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 54,
          borderRadius: 30,
          borderWidth: 1,
          borderColor: focused ? C.accent : 'rgba(53,214,245,0.35)',
          backgroundColor: 'rgba(255,255,255,0.05)',
          paddingLeft: 14,
          paddingRight: 8,
        }}
      >
        {vision ? (
          <TouchableOpacity onPress={onPickImage} style={{ padding: 6 }}>
            <Ionicons name="image-outline" size={24} color={C.accent} />
          </TouchableOpacity>
        ) : null}
        <TextInput
          ref={inputRef}
          style={{ flex: 1, color: '#fff', fontSize: 16, maxHeight: 110, paddingVertical: 10 }}
          value={input}
          onChangeText={onChangeInput}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Mesajını yaz…"
          placeholderTextColor="#6F8798"
          multiline
        />
        {micReady ? (
          <TouchableOpacity onPress={onMic} disabled={busy || transcribing} style={{ padding: 8 }}>
            {transcribing ? (
              <ActivityIndicator size="small" color={C.accent} />
            ) : (
              <Ionicons
                name={listening ? 'stop-circle' : 'mic-outline'}
                size={26}
                color={listening ? '#FF4D4F' : C.accent}
              />
            )}
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          onPress={busy ? onStop : onSend}
          style={{ padding: 8, opacity: busy || canSend ? 1 : 0.4 }}
        >
          <Ionicons name={busy ? 'stop-circle' : 'paper-plane-outline'} size={26} color={C.accent} />
        </TouchableOpacity>
      </View>
    </View>
  );
            }
         
