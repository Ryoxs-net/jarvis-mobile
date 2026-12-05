import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Image, ImageBackground,
  Animated, Easing, Dimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { initLlama } from 'llama.rn';

const BASE = 'https://huggingface.co/ggml-org/Qwen2.5-VL-3B-Instruct-GGUF/resolve/main/';
const MODEL_URL = BASE + 'Qwen2.5-VL-3B-Instruct-Q4_K_M.gguf';
const MMPROJ_URL = BASE + 'mmproj-Qwen2.5-VL-3B-Instruct-Q8_0.gguf';
const DIR = FileSystem.documentDirectory;
const MODEL_PATH = DIR + 'qwenvl3b.gguf';
const MMPROJ_PATH = DIR + 'qwenvl3b-mmproj.gguf';
const SIZES = [224, 336, 448];
const SIZE_NAMES = { 224: 'hızlı', 336: 'orta', 448: 'detaylı' };
const MONO = Platform.select({ android: 'monospace', ios: 'Menlo' });

const SYSTEM_PROMPT =
  'Sen Jarvis adlısın, kullanıcının samimi, neşeli ve sıcak bir arkadaşısın. Kullanıcıya "sen" diye hitap et, resmi konuşma, doğal ve kısa cümleler kur, arada hafif espri yapabilirsin, ara sıra bir emoji kullan. Kullanıcı hangi dilde yazarsa o dilde cevap ver. Önce soruya net cevap ver, sonra gerekirse kısaca sohbet et. Emin olmadığın şeyleri uydurma, bilmiyorsan dürüstçe "bilmiyorum" de. Hesaplamaları adım adım yap.';

function inline(line) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.length > 4 && p.startsWith('**') && p.endsWith('**')) {
      return <Text key={i} style={s.bold}>{p.slice(2, -2)}</Text>;
    }
    if (p.length > 2 && p.startsWith('`') && p.endsWith('`')) {
      return <Text key={i} style={s.inlineCode}>{p.slice(1, -1)}</Text>;
    }
    return p;
  });
}

function Markdown({ text }) {
  const blocks = text.split('```');
  return (
    <View>
      {blocks.map((b, bi) => {
        if (bi % 2 === 1) {
          const code = b.replace(/^[^\n]*\n/, '').replace(/\n$/, '');
          return (
            <View key={bi} style={s.codeBox}>
              <Text selectable style={s.codeText}>{code}</Text>
            </View>
          );
        }
        return b.split('\n').map((ln, li) => {
          const key = bi + '-' + li;
          const t = ln.trimEnd();
          if (!t.trim()) return <View key={key} style={{ height: 6 }} />;
          const h = t.match(/^(#{1,3})\s+(.*)/);
          if (h) {
            return <Text key={key} style={s.h}>{inline(h[2])}</Text>;
          }
          const bl = t.match(/^\s*([-*•]|\d+\.)\s+(.*)/);
          if (bl) {
            const dot = /\d/.test(bl[1]) ? bl[1] : '•';
            return (
              <View key={key} style={s.bulletRow}>
                <Text style={s.bulletDot}>{dot}</Text>
                <Text selectable style={[s.botText, { flex: 1 }]}>{inline(bl[2])}</Text>
              </View>
            );
          }
          return <Text key={key} selectable style={s.botText}>{inline(t)}</Text>;
        });
      })}
    </View>
  );
}

function Splash({ onDone }) {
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
      <Animated.Text style={[s.splashText, { opacity: textOpacity }]}>JARVIS</Animated.Text>
    </Animated.View>
  );
}

export default function App() {
  const [splash, setSplash] = useState(true);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Main />
      {splash && <Splash onDone={() => setSplash(false)} />}
    </View>
  );
}

function Main() {
  const [stage, setStage] = useState('checking');
  const [progress, setProgress] = useState(0);
  const [errorText, setErrorText] = useState('');
  const [vision, setVision] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [focused, setFocused] = useState(false);
  const [pendingImage, setPendingImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [bgUri, setBgUri] = useState(null);
  const [photoSize, setPhotoSize] = useState(336);
  const ctxRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    (async () => {
      const old = ['model.gguf', 'model3b.gguf', 'gemma4b.gguf', 'gemma4b-mmproj.gguf'];
      for (const f of old) {
        try {
          await FileSystem.deleteAsync(DIR + f, { idempotent: true });
        } catch (e) {}
      }
      try {
        const files = await FileSystem.readDirectoryAsync(DIR);
        const bg = files.find((f) => f.startsWith('bg-'));
        if (bg) setBgUri(DIR + bg);
      } catch (e) {}
      const a = await FileSystem.getInfoAsync(MODEL_PATH);
      const b = await FileSystem.getInfoAsync(MMPROJ_PATH);
      if (a.exists && b.exists) loadModel();
      else setStage('needModel');
    })();
  }, []);

  function cycleSize() {
    const i = SIZES.indexOf(photoSize);
    setPhotoSize(SIZES[(i + 1) % SIZES.length]);
  }

  async function clearBackground(reset = true) {
    try {
      const files = await FileSystem.readDirectoryAsync(DIR);
      for (const f of files) {
        if (f.startsWith('bg-')) await FileSystem.deleteAsync(DIR + f, { idempotent: true });
      }
    } catch (e) {}
    if (reset) setBgUri(null);
  }

  async function pickBackground() {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (r.canceled) return;
    try {
      await clearBackground(false);
      const dest = DIR + 'bg-' + Date.now() + '.jpg';
      await FileSystem.copyAsync({ from: r.assets[0].uri, to: dest });
      setBgUri(dest);
    } catch (e) {}
  }

  async function downloadFile(url, path, from, to) {
    const info = await FileSystem.getInfoAsync(path);
    if (info.exists) {
      setProgress(to);
      return;
    }
    const tmp = path + '.part';
    const dl = FileSystem.createDownloadResumable(url, tmp, {}, (p) =>
      setProgress(from + (to - from) * (p.totalBytesWritten / p.totalBytesExpectedToWrite))
    );
    await dl.downloadAsync();
    await FileSystem.moveAsync({ from: tmp, to: path });
  }

  async function downloadModel() {
    try {
      setStage('downloading');
      await downloadFile(MODEL_URL, MODEL_PATH, 0, 0.7);
      await downloadFile(MMPROJ_URL, MMPROJ_PATH, 0.7, 1);
      loadModel();
    } catch (e) {
      setErrorText('İndirme başarısız: ' + e.message + '\nİnterneti kontrol edip tekrar dene.');
      setStage('error');
    }
  }

  async function loadModel() {
    try {
      setStage('loading');
      const ctx = await initLlama({
        model: MODEL_PATH.replace('file://', ''),
        n_ctx: 4096,
        n_gpu_layers: 0,
        ctx_shift: false,
      });
      let ok = false;
      try {
        ok = await ctx.initMultimodal({
          path: MMPROJ_PATH.replace('file://', ''),
          use_gpu: false,
        });
      } catch (e) {
        ok = false;
      }
      setVision(!!ok);
      ctxRef.current = ctx;
      setStage('ready');
    } catch (e) {
      setErrorText('Model yüklenemedi: ' + e.message);
      setStage('error');
    }
  }

  async function pickImage() {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (r.canceled) return;
    const a = r.assets[0];
    setPendingImage({ uri: a.uri, width: a.width, height: a.height });
  }

  async function send() {
    const text = input.trim();
    if ((!text && !pendingImage) || busy || !ctxRef.current) return;
    setBusy(true);
    const picked = pendingImage;
    setInput('');
    setPendingImage(null);

    let imgUri = null;
    if (picked) {
      try {
        const size = picked.width >= picked.height ? { width: photoSize } : { height: photoSize };
        const out = await ImageManipulator.manipulateAsync(picked.uri, [{ resize: size }], {
          compress: 0.8,
          format: ImageManipulator.SaveFormat.JPEG,
        });
        imgUri = out.uri;
      } catch (e) {
        imgUri = picked.uri;
      }
    }

    const userMsg = { role: 'user', content: text || 'Bu fotoğrafı anlat.', image: imgUri };
    const history = [...messages, userMsg];
    setMessages([
      ...history,
      { role: 'assistant', content: imgUri ? 'Fotoğrafa bakıyorum… 0 sn' : '…' },
    ]);

    const recent = history.slice(-7).map((m) => {
      if (m === userMsg && m.image) {
        return {
          role: 'user',
          content: [
            { type: 'text', text: m.content + '\n\nKısa ve net cevap ver.' },
            { type: 'image_url', image_url: { url: m.image } },
          ],
        };
      }
      return { role: m.role, content: m.image ? '[fotoğraf] ' + m.content : m.content };
    });
    const prompt = [{ role: 'system', content: SYSTEM_PROMPT }, ...recent];

    let acc = '';
    let first = null;
    let count = 0;
    const started = Date.now();
    const update = (t, stats) =>
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = { role: 'assistant', content: t, stats };
        return copy;
      });

    let timer = null;
    if (imgUri) {
      timer = setInterval(() => {
        if (first === null) {
          update('Fotoğrafa bakıyorum… ' + Math.round((Date.now() - started) / 1000) + ' sn');
        }
      }, 1000);
    }

    try {
      await ctxRef.current.completion(
        {
          messages: prompt,
          n_predict: imgUri ? 400 : 768,
          temperature: 0.6,
          stop: ['<|im_end|>'],
        },
        (d) => {
          if (first === null) first = Date.now();
          count += 1;
          acc += d.token;
          update(acc);
        }
      );
    } catch (e) {
      acc = acc || 'Bir hata oldu: ' + e.message;
    }
    if (timer) clearInterval(timer);

    const end = Date.now();
    let stats = null;
    if (first !== null) {
      const firstSec = Math.round(((first - started) / 1000) * 10) / 10;
      const tps = count > 1 ? Math.round(((count - 1) / ((end - first) / 1000)) * 10) / 10 : 0;
      stats = '⏱ ilk kelime ' + firstSec + ' sn · hız ' + tps + ' tok/sn';
    }
    update(acc, stats);
    setBusy(false);
  }

  function stop() {
    ctxRef.current?.stopCompletion();
  }

  function newChat() {
    if (!busy) setMessages([]);
  }

  if (stage !== 'ready') {
    return (
      <View style={s.center}>
        <StatusBar style="light" />
        <Text style={s.title}>Jarvis Mobile</Text>
        {stage === 'checking' && <ActivityIndicator color={C.accent} />}
        {stage === 'needModel' && (
          <>
            <Text style={s.info}>
              İlk kurulum için yapay zekâ modelini (yaklaşık 2.8 GB) indirmen lazım. Wi-Fi'a bağlan. Bundan sonra internet gerekmez.
            </Text>
            <TouchableOpacity style={s.btn} onPress={downloadModel}>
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
            <TouchableOpacity style={s.btn} onPress={downloadModel}>
              <Text style={s.btnText}>Tekrar dene</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    );
  }

  const Wrap = bgUri ? ImageBackground : View;
  const wrapProps = bgUri ? { source: { uri: bgUri }, resizeMode: 'cover' } : {};
  const canSend = input.trim().length > 0 || !!pendingImage;

  return (
    <Wrap style={{ flex: 1, backgroundColor: C.bg }} {...wrapProps}>
      {bgUri ? <View style={s.shade} pointerEvents="none" /> : null}
      <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <StatusBar style="light" />
        <View style={s.headerRow}>
          <Text style={s.header}>Jarvis</Text>
          <View style={s.headerBtns}>
            {bgUri ? (
              <TouchableOpacity onPress={() => clearBackground()}>
                <Text style={s.newChat}>Varsayılan</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity onPress={pickBackground}>
              <Text style={s.newChat}>Arka plan</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={newChat}>
              <Text style={s.newChat}>Yeni sohbet</Text>
            </TouchableOpacity>
          </View>
        </View>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={{ padding: 12 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: !busy })}
          ListEmptyComponent={
            <Text style={s.empty}>
              Bir şey sor{vision ? ' ya da fotoğraf gönder' : ''}. İnternet kapalıyken de çalışırım.
            </Text>
          }
          renderItem={({ item, index }) => {
            const streaming = busy && index === messages.length - 1 && item.role === 'assistant';
            return (
              <View style={[s.bubble, item.role === 'user' ? s.user : s.bot]}>
                {item.image ? <Image source={{ uri: item.image }} style={s.img} /> : null}
                {item.role === 'user' ? (
                  <Text style={s.userText}>{item.content}</Text>
                ) : (
                  <Markdown text={item.content + (streaming ? ' ▍' : '')} />
                )}
                {item.stats ? <Text style={s.stats}>{item.stats}</Text> : null}
              </View>
            );
          }}
        />
        <View style={s.inputArea}>
          {pendingImage ? (
            <View style={s.previewWrap}>
              <View>
                <Image source={{ uri: pendingImage.uri }} style={s.thumb} />
                <TouchableOpacity style={s.thumbX} onPress={() => setPendingImage(null)}>
                  <Text style={s.thumbXText}>✕</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
          {vision ? (
            <TouchableOpacity style={s.chip} onPress={cycleSize}>
              <Text style={s.chipText}>
                📷 Foto boyutu: {photoSize} ({SIZE_NAMES[photoSize]})
              </Text>
            </TouchableOpacity>
          ) : null}
          <View style={s.inputRow}>
            <View style={[s.pill, focused && s.pillFocus]}>
              {vision ? (
                <TouchableOpacity style={s.photoBtn} onPress={pickImage}>
                  <Text style={s.photoText}>📷</Text>
                </TouchableOpacity>
              ) : null}
              <TextInput
                style={s.input}
                value={input}
                onChangeText={setInput}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder="Jarvis'e yaz…"
                placeholderTextColor="#6F8798"
                multiline
              />
            </View>
            <TouchableOpacity
              style={[s.send, !busy && !canSend && s.sendOff]}
              onPress={busy ? stop : send}
            >
              <Text style={busy ? s.stopText : s.sendText}>{busy ? '■' : '↑'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Wrap>
  );
}

const C = { bg: '#0F1E28', panel: '#183040', accent: '#F2B84B', text: '#E6EEF3' };

const s = StyleSheet.create({
  splash: { backgroundColor: '#050C11', alignItems: 'center', justifyContent: 'center' },
  ring: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 3,
    borderColor: C.accent,
  },
  splashText: { color: C.accent, fontSize: 30, fontWeight: '700', letterSpacing: 6 },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,30,40,0.55)' },
  root: { flex: 1, paddingTop: 40 },
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { color: C.accent, fontSize: 30, fontWeight: '700', marginBottom: 16 },
  info: { color: C.text, fontSize: 16, textAlign: 'center', marginVertical: 14, lineHeight: 22 },
  btn: { backgroundColor: C.accent, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
  btnText: { color: '#1A1203', fontSize: 16, fontWeight: '700' },
  barBg: { width: '100%', height: 8, backgroundColor: C.panel, borderRadius: 4 },
  barFill: { height: 8, backgroundColor: C.accent, borderRadius: 4 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  headerBtns: { flexDirection: 'row', gap: 14 },
  header: { color: C.accent, fontSize: 22, fontWeight: '700' },
  newChat: { color: C.text, fontSize: 14, opacity: 0.85 },
  empty: { color: '#9FB3C2', textAlign: 'center', marginTop: 80, fontSize: 16 },
  bubble: { maxWidth: '88%', padding: 12, borderRadius: 14, marginBottom: 8 },
  user: { alignSelf: 'flex-end', backgroundColor: C.accent },
  bot: { alignSelf: 'flex-start', backgroundColor: C.panel },
  userText: { color: '#1A1203', fontSize: 16 },
  botText: { color: C.text, fontSize: 16, lineHeight: 22 },
  bold: { fontWeight: '700', color: '#FFFFFF' },
  inlineCode: { fontFamily: MONO, backgroundColor: 'rgba(0,0,0,0.3)', color: C.accent },
  h: { color: C.accent, fontSize: 17, fontWeight: '700', marginTop: 6, marginBottom: 2 },
  bulletRow: { flexDirection: 'row', paddingLeft: 4 },
  bulletDot: { color: C.accent, width: 22, fontSize: 16, lineHeight: 22 },
  codeBox: { backgroundColor: '#08141C', borderRadius: 10, padding: 10, marginVertical: 6 },
  codeText: { color: '#CFE3F0', fontFamily: MONO, fontSize: 13 },
  stats: { color: '#9FB3C2', fontSize: 12, marginTop: 8 },
  img: { width: 200, height: 200, borderRadius: 10, marginBottom: 8 },
  inputArea: { paddingHorizontal: 10, paddingTop: 6, paddingBottom: 10 },
  previewWrap: { flexDirection: 'row', paddingLeft: 6, paddi
