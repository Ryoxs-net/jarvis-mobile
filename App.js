import React, { useEffect, useRef, useState } from 'react';
import {
  SafeAreaView, View, Text, TextInput, TouchableOpacity, FlatList,
  KeyboardAvoidingView, Platform, StatusBar, ActivityIndicator, Image, StyleSheet,
} from 'react-native';
import * as Speech from 'expo-speech';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { downloadAll, loadAll } from './model';
import { quickReply } from './quick';
import { loadProfile, saveProfile, funnyReply, buildSystemPrompt, pickGreeting } from './persona';
import { SIZES, SIZE_NAMES, cleanForSpeech, stopSpeech } from './helpers';

const BG = '#0D1B26', PANEL = '#182D3B', GOLD = '#F4BF4F', WHITE = '#F4F6FA', MUTED = '#93A7B5';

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
  const aiRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const p = await loadProfile();
        setProfile(p);
        setStatus('Model yüklənir (ilk dəfə uzun çəkə bilər)...');
        await downloadAll((x) => setProgress(x));
        setStatus('Model işə düşür...');
        aiRef.current = await loadAll();
        setMessages([{ id: 'greet', role: 'assistant', text: pickGreeting() }]);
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

  async function send() {
    const text = input.trim();
    if ((!text && !photo) || busy || !ready) return;
    const img = photo;
    const stamp = Date.now();
    const aiId = stamp + 'a';
    const userText = text || 'Bu şəkli izah et.';
    const history = messages
      .filter((m) => !m.image && m.id !== 'greet')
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
            { role: 'system', content: buildSystemPrompt(profile) },
            ...history,
            { role: 'user', content },
          ],
          n_predict: 300,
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
    setMessages([{ id: 'greet', role: 'assistant', text: pickGreeting() }]);
  }

  async function toggleMode() {
    const next = { ...profile, mode: profile.mode === 'funny' ? 'serious' : 'funny' };
    setProfile(next);
    await saveProfile(next);
  }

  if (!ready) {
    return (
      <SafeAreaView style={s.safe}>
        <StatusBar backgroundColor={BG} barStyle="light-content" />
        <View style={s.center}>
          <Text style={s.title}>Aze AI</Text>
          <ActivityIndicator color={GOLD} style={{ marginVertical: 18 }} />
          <Text style={s.muted}>{status}</Text>
          {progress > 0 && progress < 1 && (
            <Text style={s.muted}>{Math.round(progress * 100)}%</Text>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar backgroundColor={BG} barStyle="light-content" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={s.header}>
          <Text style={[s.title, { flex: 1 }]}>Aze AI</Text>
          <TouchableOpacity style={s.hBtn} onPress={toggleMode}>
            <Text style={s.hIcon}>{profile.mode === 'funny' ? '😎' : '🎯'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.hBtn} onPress={() => setSpeak((v) => !v)}>
            <Text style={s.hIcon}>{speak ? '🔊' : '🔇'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.hBtn} onPress={newChat}>
            <Text style={s.hIcon}>＋</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: 14 }}
          renderItem={({ item }) => {
            const user = item.role === 'user';
            return (
              <View style={[s.row, user ? s.rowUser : s.rowAi]}>
                <View style={[s.bubble, user ? s.bUser : s.bAi]}>
                  {item.image ? <Image source={{ uri: item.image }} style={s.img} /> : null}
                  <Text style={[s.msg, user && { color: BG }]}>{item.text}</Text>
                </View>
              </View>
            );
          }}
        />

        {photo && (
          <View style={s.preview}>
            <Image source={{ uri: photo }} style={s.thumb} />
            <TouchableOpacity onPress={() => setPhoto(null)}>
              <Text style={s.muted}>✕ Şəkli sil</Text>
            </TouchableOpacity>
          </View>
        )}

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
              value={input}
              onChangeText={setInput}
              placeholder="Aze AI-yə yaz..."
              placeholderTextColor={MUTED}
              style={s.input}
              multiline
              editable={!busy}
            />
            <TouchableOpacity
              style={[s.send, (busy || (!input.trim() && !photo)) && { opacity: 0.4 }]}
              onPress={send}
              disabled={busy || (!input.trim() && !photo)}
            >
              <Text style={s.sendIcon}>↑</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { color: GOLD, fontSize: 26, fontWeight: '900' },
  muted: { color: MUTED, fontSize: 13, textAlign: 'center', marginTop: 4 },
  header: {
    height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14,
    borderBottomWidth: 1, borderBottomColor: '#243746',
  },
  hBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  hIcon: { color: WHITE, fontSize: 22 },
  row: { flexDirection: 'row', marginBottom: 12 },
  rowUser: { justifyContent: 'flex-end' },
  rowAi: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '88%', borderRadius: 16, padding: 12 },
  bUser: { backgroundColor: GOLD },
  bAi: { backgroundColor: '#1B3342' },
  msg: { color: WHITE, fontSize: 15, lineHeight: 22 },
  img: { width: 200, height: 150, borderRadius: 10, marginBottom: 8 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingBottom: 6 },
  thumb: { width: 54, height: 54, borderRadius: 8 },
  composerArea: { padding: 12, borderTopWidth: 1, borderTopColor: '#243746' },
  size: { color: MUTED, fontSize: 12, marginBottom: 8 },
  composer: {
    minHeight: 54, maxHeight: 140, flexDirection: 'row', alignItems: 'center',
    borderRadius: 24, borderWidth: 1.5, borderColor: GOLD, backgroundColor: PANEL,
    paddingHorizontal: 8,
  },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, color: WHITE, fontSize: 15, maxHeight: 110, paddingVertical: 10 },
  send: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: GOLD,
    alignItems: 'center', justifyContent: 'center', marginLeft: 6,
  },
  sendIcon: { color: BG, fontSize: 24, fontWeight: '800' },
});
