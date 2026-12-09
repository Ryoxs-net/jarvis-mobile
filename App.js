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
import {
  loadProfile, saveProfile, funnyReply, buildSystemPrompt,
  learnNote, loadNotes, clearNotes, loadChats, saveChats,
} from './persona';
import { findFacts } from './bilik';
import { SIZES, SIZE_NAMES, cleanForSpeech, stopSpeech } from './helpers';

const TEST_HINT =
  ' Şəkildə test sualları ola bilər. Hər sualı oxu və cavabı qısa yaz, məsələn "1) B". Oxuya bilmədiyin və ya əmin olmadığın sualı "əmin deyiləm" yaz, təxmin etmə.';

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

const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' });
const DRAWER_W = 300;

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
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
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
  const [chats, setChats] = useState([]);
  const [drawer, setDrawer] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [noteCount, setNoteCount] = useState(0);
  const [plusMenu, setPlusMenu] = useState(false);
  const aiRef = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const chatIdRef = useRef(null);
  const chatsRef = useRef([]);
  const drawerX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    (async () => {
      try {
        const p = await loadProfile();
        setProfile(p);
        const saved = await loadChats();
        chatsRef.current = saved;
        setChats(saved);
        setNoteCount((await loadNotes()).length);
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

  // Söhbət bitəndə avtomatik yadda saxla
  useEffect(() => {
    if (busy || messages.length === 0) return;
    if (!chatIdRef.current) chatIdRef.current = String(Date.now());
    const id = chatIdRef.current;
    const firstUser = messages.find((m) => m.role === 'user');
    const title = String(firstUser?.text || 'Söhbət').replace(/\s+/g, ' ').slice(0, 40);
    const entry = {
      id, title, updated: Date.now(),
      messages: messages.filter((m) => m.text !== '...'),
    };
    const next = [entry, ...chatsRef.current.filter((c) => c.id !== id)].slice(0, 50);
    commitChats(next);
  }, [messages, busy]);

  function commitChats(next) {
    chatsRef.current = next;
    setChats(next);
    saveChats(next);
  }

  function openDrawer() {
    setDrawer(true);
    drawerX.setValue(0);
    Animated.timing(drawerX, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }

  function closeDrawer() {
    Animated.timing(drawerX, { toValue: 0, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      setDrawer(false);
    });
  }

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

  async function pickPhoto(fromCamera) {
    setPlusMenu(false);
    try {
      let r;
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setMessages((m) => [...m, { id: Date.now() + 'c', role: 'assistant', text: 'Kamera icazəsi verilmədi. Telefon ayarlarından Aze AI üçün kameranı aç.' }]);
          return;
        }
        r = await ImagePicker.launchCameraAsync({ quality: 0.8 });
      } else {
        r = await ImagePicker.launchImageLibraryAsync({ quality: 0.8 });
      }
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

    // 1) Modelsiz cavablar: yadda saxla, salam, saat, tarix, hesablama, öyrədilən zarafatlar
    if (!img) {
      const learned = await learnNote(text);
      if (learned) {
        setNoteCount((await loadNotes()).length);
        show(learned);
        say(learned);
        return;
      }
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
      const notes = await loadNotes();
      const facts = findFacts(userText);
      const sys =
        buildSystemPrompt(profile, notes) +
        (facts.length ? ' Dəqiq məlumat: ' + facts.join(' ') : '') +
        (img ? TEST_HINT : '');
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
            { role: 'system', content: sys },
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
    chatIdRef.current = null;
    setMessages([]);
    if (drawer) closeDrawer();
  }

  function openChat(c) {
    if (busy) return;
    chatIdRef.current = c.id;
    setMessages(c.messages || []);
    closeDrawer();
  }

  function deleteChat(id) {
    commitChats(chatsRef.current.filter((c) => c.id !== id));
    if (chatIdRef.current === id) {
      chatIdRef.current = null;
      setMessages([]);
    }
  }

  async function setMode(mode) {
    const next = { ...profile, mode };
    setProfile(next);
    await saveProfile(next);
  }

  async function wipeNotes() {
    await clearNotes();
    setNoteCount(0);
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
          <TouchableOpacity style={s.hBtn} onPress={openDrawer}>
            <Text style={s.hIcon}>☰</Text>
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 8 }}>
            <Text style={s.brand}>Aze AI</Text>
            <Text style={s.sub}>Azərbaycan dilində süni intellekt</Text>
          </View>
          <TouchableOpacity style={s.hBtn} onPress={newChat}>
            <Text style={s.hIcon}>✎</Text>
          </TouchableOpacity>
        </View>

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
            contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const user = item.role === 'user';
              if (user) {
                return (
                  <Pop style={[s.row, s.rowUser]}>
                    <View style={s.bUser}>
                      {item.image ? <Image source={{ uri: item.image }} style={s.img} /> : null}
                      <Text style={s.userText}>{item.text}</Text>
                    </View>
                  </Pop>
                );
              }
              return (
                <View style={s.rowAi}>
                  <Text style={s.aiText} selectable>{item.text}</Text>
                </View>
              );
            }}
            ListFooterComponent={
              busy ? (
                <View style={{ alignItems: 'flex-start' }}>
                  <VoiceOrb size={36} active />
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
          {plusMenu && (
            <View style={s.plusMenu}>
              <TouchableOpacity style={s.plusItem} onPress={() => pickPhoto(true)}>
                <Text style={s.plusItemText}>📷  Şəkil çək</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.plusItem} onPress={() => pickPhoto(false)}>
                <Text style={s.plusItemText}>🖼  Qalereyadan seç</Text>
              </TouchableOpacity>
            </View>
          )}
          <View style={s.composer}>
            <TouchableOpacity style={s.plusBtn} onPress={() => setPlusMenu((v) => !v)}>
              <Text style={[s.plusIcon, plusMenu && { transform: [{ rotate: '45deg' }] }]}>+</Text>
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

      {/* Yan menyu: söhbət tarixçəsi + ayarlar */}
      {drawer && (
        <View style={StyleSheet.absoluteFill}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: '#000', opacity: drawerX.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] }) },
            ]}
          >
            <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={closeDrawer} />
          </Animated.View>
          <Animated.View
            style={[
              s.drawer,
              { transform: [{ translateX: drawerX.interpolate({ inputRange: [0, 1], outputRange: [-DRAWER_W, 0] }) }] },
            ]}
          >
            <Text style={s.drawerTitle}>Aze AI</Text>

            <TouchableOpacity style={s.newBtn} onPress={newChat}>
              <Text style={s.newBtnText}>＋ Yeni söhbət</Text>
            </TouchableOpacity>

            <Text style={s.drawerLabel}>Son söhbətlər</Text>
            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              {chats.length === 0 && <Text style={s.drawerEmpty}>Hələ söhbət yoxdur</Text>}
              {chats.map((c) => (
                <View key={c.id} style={[s.chatItem, c.id === chatIdRef.current && s.chatItemOn]}>
                  <TouchableOpacity style={{ flex: 1 }} onPress={() => openChat(c)}>
                    <Text style={s.chatTitle} numberOfLines={1}>{c.title}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={s.delBtn} onPress={() => deleteChat(c.id)}>
                    <Text style={s.delText}>✕</Text>
              
