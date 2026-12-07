import React, { useEffect, useRef, useState } from 'react';
import {
  SafeAreaView, View, Text, TextInput, TouchableOpacity, FlatList,
  KeyboardAvoidingView, Platform, StatusBar, StyleSheet, ActivityIndicator,
  Alert, ScrollView
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Speech from 'expo-speech';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';

const AI_SERVER_URL = 'https://YOUR-AI-SERVER.example.com';
const HISTORY_KEY = '@aze_ai_messages_v1';
const PROFILE_KEY = '@aze_ai_profile_v1';

const C = {
  bg: '#070D1B',
  panel: '#0B1427',
  card: '#172440',
  card2: '#102039',
  cyan: '#57E7F2',
  blue: '#168BFF',
  text: '#F4F7FF',
  muted: '#A5B3CC',
  line: '#243653',
  purple: '#8B75FF',
};

export default function App() {
  const [screen, setScreen] = useState('welcome');
  const [gender, setGender] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState('normal');
  const [modeOpen, setModeOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakAnswers, setSpeakAnswers] = useState(true);
  const listRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const profile = await AsyncStorage.getItem(PROFILE_KEY);
        const saved = await AsyncStorage.getItem(HISTORY_KEY);
        if (profile) {
          const parsed = JSON.parse(profile);
          setGender(parsed.gender || null);
          setMode(parsed.mode || 'normal');
          setSpeakAnswers(parsed.speakAnswers !== false);
          setScreen('chat');
        }
        if (saved) setMessages(JSON.parse(saved));
      } catch (e) {
        console.warn('Could not load saved data', e);
      }
    })();
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(messages)).catch(() => {});
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  useEffect(() => {
    AsyncStorage.setItem(PROFILE_KEY, JSON.stringify({
      gender, mode, speakAnswers
    })).catch(() => {});
  }, [gender, mode, speakAnswers]);

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('error', (event) => {
    setListening(false);
    Alert.alert('Səs tanıma xətası', event?.message || 'Mikrofonu yoxla.');
  });
  useSpeechRecognitionEvent('result', (event) => {
    const transcript = event?.results?.[0]?.transcript;
    if (transcript) setInput(transcript);
  });

  function beginVoiceInput() {
    try {
      ExpoSpeechRecognitionModule.requestPermissionsAsync().then((permission) => {
        if (!permission?.granted) {
          Alert.alert('Mikrofon icazəsi', 'Səsli yazı üçün mikrofon icazəsi ver.');
          return;
        }
        ExpoSpeechRecognitionModule.start({
          lang: 'az-AZ',
          interimResults: true,
          continuous: false,
        });
      }).catch(() => {
        Alert.alert('Səsli yazı', 'Səs tanıma qurulmayıb. Aşağıdakı quraşdırma addımlarını yerinə yetir.');
      });
    } catch (e) {
      Alert.alert('Səsli yazı', 'Səs tanıma modulu hazır deyil.');
    }
  }

  function stopVoiceInput() {
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch (e) {
      setListening(false);
    }
  }

  async function sendMessage(textOverride) {
    const question = (textOverride ?? input).trim();
    if (!question || busy) return;

    if (!AI_SERVER_URL.startsWith('https://') ||
        AI_SERVER_URL.includes('YOUR-AI-SERVER')) {
      Alert.alert(
        'AI server qoşulmayıb',
        'AI_SERVER_URL hissəsinə öz AI serverinin HTTPS ünvanını yaz. API açarını App.js-ə yazma.'
      );
      return;
    }

    const userMessage = {
      id: `${Date.now()}-user`,
      role: 'user',
      text: question,
      createdAt: new Date().toISOString(),
    };
    const next = [...messages, userMessage];
    setMessages(next);
    setInput('');
    setBusy(true);

    try {
      const response = await fetch(`${AI_SERVER_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          language: 'az',
          profile: { gender },
          messages: next.slice(-16).map(m => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.text,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || `Server xətası (${response.status})`);
      if (typeof data.answer !== 'string' || !data.answer.trim()) {
        throw new Error('AI boş cavab göndərdi.');
      }

      const answer = {
        id: `${Date.now()}-assistant`,
        role: 'assistant',
        text: data.answer.trim(),
        createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, answer]);

      if (speakAnswers) {
        Speech.stop();
        Speech.speak(answer.text, { language: 'az-AZ', rate: 0.95 });
      }
    } catch (e) {
      setMessages(prev => [...prev, {
        id: `${Date.now()}-error`,
        role: 'assistant',
        text: `AI serverinə qoşulmaq alınmadı: ${e.message}\n\nİnterneti və server ünvanını yoxla.`,
        createdAt: new Date().toISOString(),
      }]);
    } finally {
      setBusy(false);
    }
  }

  function clearChat() {
    Alert.alert('Yeni söhbət', 'Cari söhbət tarixçəsini təmizləyək?', [
      { text: 'Ləğv et', style: 'cancel' },
      {
        text: 'Təmizlə',
        style: 'destructive',
        onPress: async () => {
          setMessages([]);
          await AsyncStorage.removeItem(HISTORY_KEY).catch(() => {});
        },
      },
    ]);
  }

  function chooseGender(value) {
    setGender(value);
    setScreen('chat');
  }

  function renderMessage({ item }) {
    const user = item.role === 'user';
    return (
      <View style={[styles.messageRow, user ? styles.userRow : styles.aiRow]}>
        {!user && <View style={styles.smallAvatar}><Text style={styles.smallAvatarText}>A</Text></View>}
        <View style={[styles.bubble, user ? styles.userBubble : styles.aiBubble]}>
          <Text style={styles.messageText}>{item.text}</Text>
          <Text style={[styles.messageMeta, user && styles.userMeta]}>
            {user ? 'Sən' : 'AZE AI'}
          </Text>
        </View>
      </View>
    );
  }

  if (screen === 'welcome') {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" backgroundColor={C.bg} />
        <View style={styles.welcome}>
          <View style={styles.logoLarge}><Text style={styles.logoLetter}>A</Text></View>
          <Text style={styles.brandTitle}>Aze AI</Text>
          <Text style={styles.welcomeHeading}>Salam! Mən Aze AI-yam.</Text>
          <Text style={styles.welcomeCopy}>Azərbaycan dilində süni intellekt köməkçin.</Text>
          <View style={styles.welcomeCards}>
            <TouchableOpacity style={styles.welcomeCard} onPress={() => setScreen('chat')}>
              <Text style={styles.cardIcon}>◌</Text>
              <Text style={styles.cardTitle}>Söhbət</Text>
              <Text style={styles.cardCopy}>Sualını yaz və cavab al</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.welcomeCard} onPress={() => setScreen('gender')}>
              <Text style={styles.cardIcon}>⚙</Text>
              <Text style={styles.cardTitle}>Fərdiləşdir</Text>
              <Text style={styles.cardCopy}>Öz üslubunu seç</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.primaryButton} onPress={() => setScreen('gender')}>
            <Text style={styles.primaryButtonText}>Başlayaq  →</Text>
          </TouchableOpacity>
          <Text style={styles.footer}>Süni intellekt cavabları səhv edə bilər.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (screen === 'gender') {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" backgroundColor={C.bg} />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setScreen('welcome')}><Text style={styles.back}>‹</Text></TouchableOpacity>
          <Text style={styles.headerTitle}>Aze AI-ni fərdiləşdir</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.genderScreen}>
          <Text style={styles.welcomeHeading}>Səni necə çağıraq?</Text>
          <Text style={styles.welcomeCopy}>Bu seçim yalnız müraciət tərzini fərdiləşdirmək üçündür.</Text>
          <TouchableOpacity style={[styles.genderCard, gender === 'male' && styles.selectedCard]} onPress={() => setGender('male')}>
            <Text style={styles.genderEmoji}>👦</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Oğlan</Text>
              <Text style={styles.cardCopy}>Bu üslubu seç</Text>
            </View>
            <Text style={styles.check}>{gender === 'male' ? '✓' : '○'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.genderCard, gender === 'female' && styles.selectedCard]} onPress={() => setGender('female')}>
            <Text style={styles.genderEmoji}>👧</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Qız</Text>
              <Text style={styles.cardCopy}>Bu üslubu seç</Text>
            </View>
            <Text style={styles.check}>{gender === 'female' ? '✓' : '○'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => setGender('unspecified')}>
            <Text style={styles.secondaryButtonText}>Seçim etmək istəmirəm</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryButton} onPress={() => setScreen('chat')}>
            <Text style={styles.primaryButtonText}>Davam et  →</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.logoSmall}><Text style={styles.logoSmallLetter}>A</Text></View>
            <View>
              <Text style={styles.headerTitle}>Aze AI</Text>
              <Text style={styles.headerSubtitle}>Azərbaycan dilində süni intellekt</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.headerIconButton} onPress={() => setModeOpen(!modeOpen)}>
            <Text style={styles.headerIcon}>⚙</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerIconButton} onPress={clearChat}>
            <Text style={styles.headerIcon}>＋</Text>
          </TouchableOpacity>
        </View>

        {modeOpen && (
          <View style={styles.modePanel}>
            {[
              ['normal', '😊 Normal'],
              ['zarafatcıl', '😎 Zarafatcıl'],
              ['ciddi', '🎯 Ciddi'],
            ].map(([value, label]) => (
              <TouchableOpacity key={value} style={[styles.modeChip, mode === value && styles.modeChipActive]} onPress={() => { setMode(value); setModeOpen(false); }}>
                <Text style={styles.modeText}>{label}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.modeChip} onPress={() => setSpeakAnswers(v => !v)}>
              <Text style={styles.modeText}>{speakAnswers ? '🔊 Səs açıq' : '🔇 Səs bağlı'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modeChip} onPress={() => setScreen('gender')}>
              <Text style={styles.modeText}>👤 Profil</Text>
            </TouchableOpacity>
          </View>
        )}

        {messages.length === 0 ? (
          <ScrollView contentContainerStyle={styles.emptyState}>
            <View style={styles.voiceOrb}><Text style={styles.wave}>▂▅▇▅▂</Text></View>
            <Text style={styles.emptyTitle}>Salam! Mən Aze AI-yam.</Text>
            <Text style={styles.emptyCopy}>Sənə necə kömək edə bilərəm?</Text>
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.actionCard} onPress={() => setInput('Özünü təqdim et')}>
                <Text style={styles.actionIcon}>▢</Text>
                <Text style={styles.actionTitle}>Söhbət</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionCard} onPress={listening ? stopVoiceInput : beginVoiceInput}>
                <Text style={styles.actionIcon}>♩</Text>
                <Text style={styles.actionTitle}>{listening ? 'Dinləyir...' : 'Səsli əmr'}</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.suggestions}>
              {['Mənə maraqlı bir şey öyrət', 'Aze AI nə edə bilər?', 'Mənimlə Azərbaycan dilində danış'].map(s => (
                <TouchableOpacity key={s} style={styles.suggestion} onPress={() => setInput(s)}>
                  <Text style={styles.suggestionText}>{s}</Text>
                  <Text style={styles.suggestionArrow}>↗</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        ) : (
          <FlatList ref={listRef} data={messages} renderItem={renderMessage} keyExtractor={item => item.id} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled" />
        )}

        {busy && <View style={styles.loading}><ActivityIndicator color={C.cyan} /><Text style={styles.loadingText}>Aze AI cavab hazırlayır...</Text></View>}

        <View style={styles.composerArea}>
          <View style={styles.composer}>
            <TextInput value={input} onChangeText={setInput} placeholder="Mesajını yaz..." placeholderTextColor={C.muted} style={styles.input} multiline maxLength={8000} editable={!busy} />
            <TouchableOpacity style={styles.micButton} onPress={listening ? stopVoiceInput : beginVoiceInput}>
              <Text style={styles.micIcon}>{listening ? '■' : '♩'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sendButton} onPress={() => sendMessage()} disabled={!input.trim() || busy}>
              <Text style={styles.sendIcon}>➤</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.footer}>Aze AI cavabları səhv edə bilər · Vacib məlumatları yoxla</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { flex: 1, backgroundColor: C.bg },
  welcome: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center' },
  logoLarge: { width: 90, height: 90, borderRadius: 28, backgroundColor: '#102B4A', borderWidth: 1.5, borderColor: C.cyan, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  logoLetter: { fontSize: 52, fontWeight: '900', color: C.cyan },
  brandTitle: { fontSize: 30, fontWeight: '900', color: C.text },
  welcomeHeading: { color: C.text, fontSize: 23, fontWeight: '800', textAlign: 'center', marginTop: 20 },
  welcomeCopy: { color: C.muted, fontSize: 14, textAlign: 'center', lineHeight: 22, marginTop: 10, marginBottom: 24 },
  welcomeCards: { flexDirection: 'row', gap: 12, width: '100%' },
  welcomeCard: { flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 16, minHeight: 125, justifyContent: 'center' },
  cardIcon: { color: C.cyan, fontSize: 28, marginBottom: 8 },
  cardTitle: { color: C.text, fontSize: 16, fontWeight: '800' },
  cardCopy: { color: C.muted, fontSize: 12, marginTop: 5, lineHeight: 18 },
  primaryButton: { backgroundColor: C.blue, borderRadius: 16, minHeight: 52, alignItems: 'center', justifyContent: 'center', width: '100%', marginTop: 22 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  secondaryButton: { borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 14, alignItems: 'center', marginTop: 14 },
  secondaryButtonText: { color: C.muted, fontWeight: '600' },
  footer: { color: '#71829D', fontSize: 10, textAlign: 'center', marginTop: 9, lineHeight: 15 },
  header: { minHeight: 72, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, borderBottomWidth: 1, borderBottomColor: C.line, gap: 9 },
  brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoSmall: { width: 43, height: 43, borderRadius: 14, backgroundColor: '#102B4A', borderWidth: 1, borderColor: C.cyan, alignItems: 'center', justifyContent: 'center' },
  logoSmallLetter: { color: C.cyan, fontSize: 26, fontWeight: '900' },
  headerTitle: { color: C.text, fontSize: 19, fontWeight: '900' },
  headerSubtitle: { color: C.muted, fontSize: 10, marginTop: 3 },
  headerIconButton: { width: 38, height: 40, borderRadius: 12, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  headerIcon: { color: C.cyan, fontSize: 23 },
  back: { color: C.cyan, fontSize: 32, marginRight: 10 },
  genderScreen: { flex: 1, justifyContent: 'center', padding: 22 },
  genderCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 17, marginBottom: 12, gap: 13 },
  selectedCard: { borderColor: C.cyan, backgroundColor: '#122D46' },
  genderEmoji: { fontSize: 30 },
  check: { color: C.cyan, fontSize: 22 },
  modePanel: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, backgroundColor: C.panel, borderBottomWidth: 1, borderColor: C.line },
  modeChip: { borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, paddingVertical: 9, paddingHorizontal: 12 },
  modeChipActive: { borderColor: C.cyan, backgroundColor: '#12324D' },
  modeText: { color: C.text, fontSize: 12 },
  emptyState: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  voiceOrb: { width: 150, height: 150, borderRadius: 75, backgroundColor: '#102B49', borderWidth: 1.5, borderColor: C.cyan, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  wave: { color: C.cyan, fontSize: 35, fontWeight: '900' },
  emptyTitle: { color: C.text, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  emptyCopy: { color: C.muted, fontSize: 15, marginTop: 10, marginBottom: 25 },
  actionRow: { flexDirection: 'row', gap: 12, width: '100%', marginBottom: 16 },
  actionCard: { flex: 1, backgroundColor: C.card, borderRadius: 17, borderWidth: 1, borderColor: C.line, minHeight: 94, alignItems: 'center', justifyContent: 'center' },
  actionIcon: { color: C.cyan, fontSize: 25, marginBottom: 5 },
  actionTitle: { color: C.text, fontWeight: '700' },
  suggestions: { width: '100%', gap: 9 },
  suggestion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13 },
  suggestionText: { color: C.text, fontSize: 13, flex: 1 },
  suggestionArrow: { color: C.cyan, fontSize: 19, marginLeft: 8 },
  messages: { padding: 14, paddingBottom: 24 },
  messageRow: { flexDirection: 'row', marginBottom: 16, alignItems: 'flex-end' },
  userRow: { justifyContent: 'flex-end' },
  aiRow: { justifyContent: 'flex-start' },
  smallAvatar: { width: 29, height: 29, borderRadius: 10, backgroundColor: '#12344F', borderWidth: 1, borderColor: C.cyan, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  smallAvatarText: { color: C.cyan, fontWeight: '900' },
  bubble: { maxWidth: '84%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12 },
  u
