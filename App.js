import React, { useEffect, useRef, useState } from 'react';
import {
  SafeAreaView, View, Text, TextInput, TouchableOpacity, FlatList,
  KeyboardAvoidingView, Platform, StatusBar, ActivityIndicator, Image,
  StyleSheet, Animated, Easing, ScrollView,
} from 'react-native';
import * as Speech from 'expo-speech';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { downloadAll, loadAll } from './model';
import { quickReply } from './quick';
import { loadProfile, saveProfile, funnyReply, buildSystemPrompt } from './persona';
import { findFacts } from './bilik';
const TEST_HINT = ' Şəkildə test sualları ola bilər. Hər sualı oxu və cavabı qısa yaz, məsələn "1) B". Oxuya bilmədiyin və ya əmin olmadığın sualı "əmin deyiləm" yaz, təxmin etmə.';
import {SIZES, SIZE_NAMES, cleanForSpeech, stopSpeech } from './helpers';

const C = {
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

// ---------- Animasiyalı səs kürəsi ----------
function VoiceOrb({ size = 150, active = false }) {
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
function FadeIn({ children, delay = 0, style }) {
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

function Pop({ children, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View
      style={[style, {
        opacity: v,
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
      }]}
    >
      {children}
    </Animated.View>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('Başlayır...');
  const [progress, setProgress] = useState(0);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState({ gender: null, mode: 'funny' });
  const [sizeIdx, setSizeIdx] = useState(1);
  const [photo, setPhoto] = useState(null);
  const [speak, setSpeak] = useState(true);
  const [panel, setPanel] = useState(false);
  const aiRef = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const p = await loadProfile();
        setProfile(p);
        setStatus('Model yüklənir (ilk dəfə uzun çəkə bilər)...');
        await downloadAll((x) => setProgress(x));
        setStatus('Model işə düşür...');
        aiRef.current = await loadAll();
        setReady(true);
      } catch (e) {
        setStatus('Xəta: ' + e.message);
      }
    })();
  }, []);

  useEffect(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  function say(t) {
    if (!speak) return;
    try {
      stopSpeech();
      Speech.speak(cleanForSpeech(t), { language: 'tr-TR', rate: 0.95 });
    } catch (e) {}
  }

  async function shrink(uri) {
    try {
      const r = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize: { width: SIZES[sizeIdx] } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
      );
      return r.uri;
    } catch (e) {
      return uri;
    }
  }

  async function pickPhoto() {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ quality: 0.8 });
      if (!r.canceled) setPhoto(r.assets[0].uri);
    } catch (e) {}
  }

  function onMic() {
    setMessages((m) => [...m, { id: Date.now() + 'm', role: 'assistant', text: 'Mikrofon tezliklə qoşulacaq 🎤' }]);
  }

  async function send() {
    const text = input.trim();
    if ((!text && !photo) || busy || !ready) return;
    const img = photo;
    const stamp = Date.now();
    const aiId = stamp + 'a';
    const userText = text || 'Bu şəkli izah et.';
    const history = messages
      .filter((m) => !m.image && m.text !== '...')
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.text }));

    setInput('');
    setPhoto(null);
    setMessages((m) => [...m, { id: stamp + 'u', role: 'user', text: userText, image: img }]);

    const show = (t) =>
      setMessages((m) => {
        const has = m.some((x) => x.id === aiId);
        return has
          ? m.map((x) => (x.id === aiId ? { ...x, text: t } : x))
          : [...m, { id: aiId, role: 'assistant', text: t }];
      });

    // 1) Modelsiz cavablar: salam, saat, tarix, hesablama, öyrədilən zarafatlar
    if (!img) {
      let fast = quickReply(text);
      if (!fast) fast = await funnyReply(text);
      if (fast) {
        show(fast);
        say(fast);
        return;
      }
    }

    // 2) Model
    if (img && !aiRef.current.vision) {
      show('Şəkil modulu yüklənməyib, şəkli oxuya bilmirəm.');
      return;
    }
    setBusy(true);
    show('...');
    try {
      let content = userText;
      if (img) {
        const small = await shrink(img);
        content = [
          { type: 'text', text: userText },
          { type: 'image_url', image_url: { url: small } },
        ];
      }
      let acc = '';
      const res = await aiRef.current.ctx.completion(
        {
          messages: [
         { role: 'system', content: buildSystemPrompt(profile) + (findFacts(userText).length ? ' Dəqiq məlumat: ' + findFacts(userText).join(' ') : '') + (img ? ' Şəkildə test sualları ola bilər. Hər sualı oxu və cavabı qısa yaz, məsələn "1) B". Oxuya bilmədiyin və ya əmin olmadığın sualı "əmin deyiləm" yaz, təxmin etmə.' : '') },
            ...history,
            { role: 'user', content },
          ],
          n_predict: img ? 500 : 300,
          temperature: 0.3,
          top_p: 0.9,
          stop: ['<|im_end|>'],
        },
        (d) => {
          acc += d.token || '';
          show(acc);
        }
      );
      const finalText = String(res?.text || acc).trim() || 'Cavab ala bilmədim.';
      show(finalText);
      say(finalText);
    } catch (e) {
      show('Xəta: ' + e.message);
    } finally {
      setBusy(false);
    }
  }

  function newChat() {
    if (busy) return;
    setMessages([]);
    setPanel(false);
  }

  async function setMode(mode) {
    const next = { ...profile, mode };
    setProfile(next);
    await saveProfile(next);
  }

  // ---------- Yüklənmə ekranı ----------
  if (!ready) {
    return (
      <SafeAreaView style={s.safe}>
        <StatusBar backgroundColor={C.bg} barStyle="light-content" />
        <View style={s.center}>
          <VoiceOrb size={130} active />
          <Text style={s.brand}>Aze AI</Text>
          <ActivityIndicator color={C.cyan} style={{ marginVertical: 16 }} />
          <Text style={s.muted}>{status}</Text>
          {progress > 0 && progress < 1 && (
            <Text style={s.muted}>{Math.round(progress * 100)}%</Text>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const empty = messages.length === 0;

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar backgroundColor={C.bg} barStyle="light-content" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Başlıq */}
        <View style={s.header}>
          <View style={s.logo}><Text style={{ fontSize: 24 }}>🧠</Text></View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.brand}>Aze AI</Text>
            <Text style={s.sub}>Azərbaycan dilində süni intellekt</Text>
          </View>
          <TouchableOpacity style={s.hBtn} onPress={() => setPanel(!panel)}>
            <Text style={s.hIcon}>⚙</Text>
          </TouchableOpacity>
        </View>

        {panel && (
          <View style={s.panel}>
            <TouchableOpacity style={[s.chip, profile.mode === 'funny' && s.chipOn]} onPress={() => setMode('funny')}>
              <Text style={s.chipText}>😎 Zarafatcıl</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.chip, profile.mode === 'serious' && s.chipOn]} onPress={() => setMode('serious')}>
              <Text style={s.chipText}>🎯 Ciddi</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.chip} onPress={() => setSpeak((v) => !v)}>
              <Text style={s.chipText}>{speak ? '🔊 Səs açıq' : '🔇 Səs bağlı'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.chip} onPress={newChat}>
              <Text style={s.chipText}>＋ Yeni söhbət</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Əsas hissə */}
        {empty ? (
          <ScrollView contentContainerStyle={s.empty} keyboardShouldPersistTaps="handled">
            <FadeIn style={{ alignItems: 'center', width: '100%' }}>
              <VoiceOrb size={150} active={busy} />
              <Text style={s.hello}>Salam! Mən Aze AI-yam.</Text>
              <Text style={s.helloSub}>Sənə necə kömək edə bilərəm?</Text>
            </FadeIn>
            <FadeIn delay={250} style={s.cards}>
              <TouchableOpacity style={s.cardBtn} onPress={() => inputRef.current?.focus()}>
                <Text style={s.cardIcon}>💬</Text>
                <Text style={s.cardText}>Söhbət</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.cardBtn} onPress={onMic}>
                <Text style={s.cardIcon}>🎤</Text>
                <Text style={s.cardText}>Səsli əmr</Text>
              </TouchableOpacity>
            </FadeIn>
          </ScrollView>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(i) => i.id}
            contentContainerStyle={{ padding: 14 }}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const user = item.role === 'user';
              return (
                <Pop style={[s.row, user ? s.rowUser : s.rowAi]}>
                  <View style={[s.bubble, user ? s.bUser : s.bAi]}>
                    {item.image ? <Image source={{ uri: item.image }} style={s.img} /> : null}
                    <Text style={s.msg}>{item.text}</Text>
                  </View>
                </Pop>
              );
            }}
            ListFooterComponent={
              busy ? (
                <View style={{ alignItems: 'center' }}>
                  <VoiceOrb size={46} active />
                </View>
              ) : null
            }
          />
        )}

        {photo && (
          <View style={s.preview}>
            <Image source={{ uri: photo }} style={s.thumb} />
            <TouchableOpacity onPress={() => setPhoto(null)}>
              <Text style={s.muted}>✕ Şəkli sil</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Mesaj sahəsi */}
        <View style={s.composerArea}>
          <TouchableOpacity onPress={() => setSizeIdx((sizeIdx + 1) % SIZES.length)}>
            <Text style={s.size}>
              Foto ölçüsü: {SIZES[sizeIdx]} ({SIZE_NAMES[SIZES[sizeIdx]]})
            </Text>
          </TouchableOpacity>
          <View style={s.composer}>
            <TouchableOpacity style={s.iconBtn} onPress={pickPhoto}>
              <Text style={s.hIcon}>🖼</Text>
            </TouchableOpacity>
            <TextInput
              ref={inputRef}
              value={input}
              onChangeText={setInput}
              placeholder="Mesajını yaz..."
              placeholderTextColor={C.muted}
              style={s.input}
              multiline
              editable={!busy}
            />
            <TouchableOpacity style={s.iconBtn} onPress={onMic}>
              <Text style={s.micIcon}>🎤</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.send, (busy || (!input.trim() && !photo)) && { opacity: 0.4 }]}
              onPress={send}
              disabled={busy || (!input.trim() && !photo)}
            >
              <Text style={s.sendIcon}>➤</Text>
            </TouchableOpacity>
          </View>
          <Text style={s.footer}>Aze AI cavabları səhv edə bilər · Vacib məlumatları yoxla</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  brand: { color: C.text, fontSize: 22, fontWeight: '900' },
  sub: { color: C.muted, fontSize: 11, marginTop: 2 },
  muted: { color: C.muted, fontSize: 13, textAlign: 'center', marginTop: 4 },
  header: {
    minHeight: 76, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16,
    borderBottomWidth: 1, borderBottomColor: C.line,
  },
  logo: {
    width: 46, height: 46, borderRadius: 14, backgroundColor: '#102B4A',
    borderWidth: 1, borderColor: C.cyan, alignItems: 'center', justifyContent: 'center',
  },
  hBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  hIcon: { color: C.cyan, fontSize: 22 },
  panel: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12,
    backgroundColor: C.panel, borderBottomWidth: 1, borderBottomColor: C.line,
  },
  chip: {
    borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line,
    paddingVertical: 9, paddingHorizontal: 12,
  },
  chipOn: { borderColor: C.cyan, backgroundColor: '#12324D' },
  chipText: { color: C.text, fontSize: 12 },
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  hello: { color: C.text, fontSize: 23, fontWeight: '900', textAlign: 'center' },
  helloSub: { color: C.muted, fontSize: 15, marginTop: 10, marginBottom: 26 },
  cards: { flexDirection: 'row', gap: 12, width: '100%' },
  cardBtn: {
    flex: 1, minHeight: 96, backgroundColor: C.card, borderRadius: 18,
    borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center',
  },
  cardIcon: { fontSize: 26, marginBottom: 8 },
  cardText: { color: C.text, fontWeight: '700' },
  row: { flexDirection: 'row', marginBottom: 12 },
  rowUser: { justifyContent: 'flex-end' },
  rowAi: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '86%', borderRadius: 18, padding: 13 },
  bUser: { backgroundColor: '#1B4F8A', borderBottomRightRadius: 4 },
  bAi: { backgroundColor: C.card, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: C.line },
  msg: { color: C.text, fontSize: 15, lineHeight: 22 },
  img: { width: 200, height: 150, borderRadius: 10, marginBottom: 8 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 6 },
  thumb: { width: 54, height: 54, borderRadius: 8 },
  composerArea: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 8 },
  size: { color: C.muted, fontSize: 12, marginBottom: 8 },
  composer: {
    minHeight: 56, maxHeight: 140, flexDirection: 'row', alignItems: 'center',
    borderRadius: 28, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.panel,
    paddingHorizontal: 8,
  },
  iconBtn: { width: 38, height: 40, alignItems: 'center', justifyContent: 'center' },
  micIcon: { fontSize: 20 },
  input: { flex: 1, color: C.text, fontSize: 15, maxHeight: 110, paddingVertical: 10, paddingHorizontal: 6 },
  send: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  sendIcon: { color: C.cyan, fontSize: 22 },
  footer: { color: '#71829D', fontSize: 10, textAlign: 'center', marginTop: 8 },
});
