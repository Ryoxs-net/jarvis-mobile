import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Image, ImageBackground,
  Animated, Easing, Dimensions, PermissionsAndroid, Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Speech from 'expo-speech';
import { initLlama } from 'llama.rn';
import { initWhisper } from 'whisper.rn';
import LiveAudioStream from '@fugood/react-native-audio-pcm-stream';
import { Buffer } from 'buffer';
import { Ionicons } from '@expo/vector-icons';
import { C, s } from './styles';
import Markdown from './Markdown';
import { handleCommand } from './commands';

const BASE = 'https://huggingface.co/ggml-org/Qwen2.5-VL-3B-Instruct-GGUF/resolve/main/';
const MODEL_URL = BASE + 'Qwen2.5-VL-3B-Instruct-Q4_K_M.gguf';
const MMPROJ_URL = BASE + 'mmproj-Qwen2.5-VL-3B-Instruct-Q8_0.gguf';
const WHISPER_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin';
const DIR = FileSystem.documentDirectory;
const MODEL_PATH = DIR + 'qwenvl3b.gguf';
const MMPROJ_PATH = DIR + 'qwenvl3b-mmproj.gguf';
const WHISPER_PATH = DIR + 'whisper-small.bin';
const SIZES = [224, 336, 448];
const SIZE_NAMES = { 224: 'hızlı', 336: 'orta', 448: 'detaylı' };

const SYSTEM_PROMPT =
  'Sen Jarvis adlısın, kullanıcının samimi, neşeli ve sıcak bir arkadaşısın. Kullanıcıya "sen" diye hitap et, resmi konuşma, doğal ve kısa cümleler kur, arada hafif espri yapabilirsin, ara sıra bir emoji kullan. Kullanıcı hangi dilde yazarsa o dilde cevap ver. Önce soruya net cevap ver, sonra gerekirse kısaca sohbet et. Emin olmadığın şeyleri uydurma, bilmiyorsan dürüstçe "bilmiyorum" de. Hesaplamaları adım adım yap.';

const HB = { paddingHorizontal: 9, paddingVertical: 4 };
const iconColor = (st, fb) => StyleSheet.flatten(st)?.color || fb;

// Sesli okuma için metni temizler (markdown, emoji, kod blokları)
function cleanForSpeech(t) {
  try {
    return String(t)
      .replace(/```[\s\S]*?```/g, ' kod bloğu ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
      .replace(/[*_#`>~|]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  } catch (e) {
    return String(t);
  }
}

function stopSpeech() {
  try {
    Speech.stop();
  } catch (e) {}
}

async function askMic() {
  if (Platform.OS !== 'android') return true;
  try {
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    return r === PermissionsAndroid.RESULTS.GRANTED;
  } catch (e) {
    return false;
  }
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
  const [speak, setSpeak] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const ctxRef = useRef(null);
  const whisperRef = useRef(null);
  const listRef = useRef(null);
  const startedRef = useRef(false);
  const listeningRef = useRef(false);
  const chunksRef = useRef([]);

  useEffect(() => {
    // Mikrofon akışını bir kere hazırla
    try {
      LiveAudioStream.init({
        sampleRate: 16000,
        channels: 1,
        bitsPerSample: 16,
        audioSource: 6,
        bufferSize: 16 * 1024,
      });
      LiveAudioStream.on('data', (data) => {
        if (!listeningRef.current) return;
        try {
          chunksRef.current.push(new Uint8Array(Buffer.from(data, 'base64')));
        } catch (e) {}
      });
    } catch (e) {}
  }, []);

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
      const w = await FileSystem.getInfoAsync(WHISPER_PATH);
      if (a.exists && b.exists && w.exists) loadModel();
      else setStage('needModel');
    })();
  }, []);

  function cycleSize() {
    const i = SIZES.indexOf(photoSize);
    setPhotoSize(SIZES[(i + 1) % SIZES.length]);
  }

  function toggleSpeak() {
    stopSpeech();
    setSpeak(!speak);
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
      await downloadFile(MODEL_URL, MODEL_PATH, 0, 0.6);
      await downloadFile(MMPROJ_URL, MMPROJ_PATH, 0.6, 0.8);
      await downloadFile(WHISPER_URL, WHISPER_PATH, 0.8, 1);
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

      // Isınma: ilk mesajın yavaş gelmemesi için modele bir kere boş cevap yazdırıyoruz
      try {
        await ctx.completion({
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: 'Merhaba' },
          ],
          n_predict: 1,
        });
      } catch (e) {}

      // Ses tanıma (Whisper). Yüklenemezse uygulama mikrofonsuz çalışmaya devam eder
      try {
        const w = await initWhisper({ filePath: WHISPER_PATH.replace('file://', '') });
        whisperRef.current = w;
        setMicReady(true);
      } catch (e) {
        setMicReady(false);
      }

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

  async function startListening() {
    if (busy || listening || transcribing || !whisperRef.current) return;
    stopSpeech();
    const ok = await askMic();
    if (!ok) {
      Alert.alert('Mikrofon izni lazım', 'Telefon ayarlarından Jarvis için mikrofon iznini aç.');
      return;
    }
    try {
      chunksRef.current = [];
      listeningRef.current = true;
      LiveAudioStream.start();
      setListening(true);
    } catch (e) {
      listeningRef.current = false;
      Alert.alert('Mikrofon açılamadı', String(e.message || e));
    }
  }

  async function stopListening() {
    if (!listeningRef.current) return;
    setListening(false);
    setTranscribing(true);
    try {
      await LiveAudioStream.stop();
    } catch (e) {}
    listeningRef.current = false;

    const chunks = chunksRef.current;
    chunksRef.current = [];
    let total = 0;
    for (const c of chunks) total += c.length;

    // 16 kHz, 16 bit = saniyede 32000 bayt. 0.6 saniyeden kısaysa boşuna çözmeyelim
    if (total < 32000 * 0.6) {
      setTranscribing(false);
      Alert.alert('Çok kısa', 'Biraz daha uzun konuş 😄');
      return;
    }

    let text = '';
    try {
      const all = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) {
        all.set(c, off);
        off += c.length;
      }
      const b64 = Buffer.from(all).toString('base64');
      const { promise } = whisperRef.current.transcribeData(b64, { language: 'tr' });
      const { result } = await promise;
      text = (result || '').trim();
    } catch (e) {
      setTranscribing(false);
      Alert.alert('Ses çözülemedi', String(e.message || e));
      return;
    }
    setTranscribing(false);
    if (text) send(text, true);
    else Alert.alert('Anlayamadım', 'Tekrar dener misin?');
  }  }

  async function send(textOverride, forceSpeak) {
    const text = (typeof textOverride === 'string' ? textOverride : input).trim();
    if ((!text && !pendingImage) || busy || !ctxRef.current) return; 
        if (!pendingImage) {
      const cmd = await handleCommand(text);
      if (cmd) {
        setInput('');
        setMessages((prev) => [
          ...prev,
          { role: 'user', content: text },
          { role: 'assistant', content: cmd },
        ]);
        if (speak || forceSpeak === true) {
          try {
            Speech.speak(cleanForSpeech(cmd), { language: 'tr-TR' });
          } catch (e) {}
        }
        return;
      }
        }
    setBusy(true);
    startedRef.current = false;
    stopSpeech();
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
          startedRef.current = true;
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

    // Sesli konuştuysan Jarvis da sesli cevap verir, yazdıysan sadece 🔊 açıksa konuşur
    if ((speak || forceSpeak === true) && acc) {
      try {
        Speech.speak(cleanForSpeech(acc), { language: 'tr-TR' });
      } catch (e) {}
    }
  }

  function stop() {
    // Model daha ilk kelimeyi yazmadan durdurmaya çalışmak telefonu çökertebiliyor
    if (!startedRef.current) return;
    try {
      ctxRef.current?.stopCompletion();
    } catch (e) {}
    stopSpeech();
  }

  function newChat() {
    if (!busy) {
      stopSpeech();
      setMessages([]);
    }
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
              Eksik dosyalar indirilecek (yapay zekâ modeli yaklaşık 2.8 GB, ses tanıma modeli yaklaşık 180 MB). Önceden indirdiklerin tekrar inmez. Wi-Fi'a bağlan. Bundan sonra internet gerekmez.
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
  const hc = iconColor(s.newChat, C.accent);
  const pc = iconColor(s.photoText, C.accent);
  const sendColor = iconColor(busy ? s.stopText : s.sendText, '#fff');

  return (
    <Wrap style={{ flex: 1, backgroundColor: C.bg }} {...wrapProps}>
      {bgUri ? <View style={s.shade} pointerEvents="none" /> : null}
      <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <StatusBar style="light" />
        <View style={s.headerRow}>
          <Text style={s.header}>Jarvis</Text>
          <View style={[s.headerBtns, { alignItems: 'center' }]}>
            <TouchableOpacity style={HB} onPress={toggleSpeak}>
              <Ionicons name={speak ? 'volume-high' : 'volume-mute'} size={22} color={hc} />
            </TouchableOpacity>
            {bgUri ? (
              <TouchableOpacity style={HB} onPress={() => clearBackground()}>
                <Ionicons name="refresh" size={22} color={hc} />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity style={HB} onPress={pickBackground}>
              <Ionicons name="color-palette-outline" size={22} color={hc} />
            </TouchableOpacity>
            <TouchableOpacity style={HB} onPress={newChat}>
              <Ionicons name="create-outline" size={22} color={hc} />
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
              Bir şey sor{vision ? ' ya da fotoğraf gönder' : ''}
              {micReady ? ', istersen mikrofonla konuş' : ''}. İnternet kapalıyken de çalışırım.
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
              <View>                <Image source={{ uri: pendingImage.uri }} style={s.thumb} />
                <TouchableOpacity style={s.thumbX} onPress={() => setPendingImage(null)}>
                  <Ionicons name="close" size={14} color={iconColor(s.thumbXText, '#fff')} />
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
          {listening || transcribing ? (
            <View style={s.chip}>
              <Text style={s.chipText}>
                {listening ? 'Dinliyorum… bitirince dur simgesine dokun' : 'Ne dediğini çözüyorum…'}
              </Text>
            </View>
          ) : null}
          {vision ? (
            <TouchableOpacity style={s.chip} onPress={cycleSize}>
              <Text style={s.chipText}>
                Foto boyutu: {photoSize} ({SIZE_NAMES[photoSize]})
              </Text>
            </TouchableOpacity>
          ) : null}
          <View style={s.inputRow}>
            <View style={[s.pill, focused && s.pillFocus]}>
              {vision ? (
                <TouchableOpacity style={s.photoBtn} onPress={pickImage}>
                  <Ionicons name="image-outline" size={24} color={pc} />
                </TouchableOpacity>
              ) : null}
              {micReady ? (
                <TouchableOpacity
                  style={s.photoBtn}
                  onPress={listening ? stopListening : startListening}
                  disabled={busy || transcribing}
                >
                  {transcribing ? (
                    <ActivityIndicator size="small" color={pc} />
                  ) : (
                    <Ionicons
                      name={listening ? 'stop-circle' : 'mic-outline'}
                      size={24}
                      color={listening ? '#FF4D4F' : pc}
                    />
                  )}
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
              onPress={() => (busy ? stop() : send())}
            >
              <Ionicons name={busy ? 'stop' : 'arrow-up'} size={busy ? 18 : 22} color={sendColor} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Wrap>
  );
}
              
