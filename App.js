import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  KeyboardAvoidingView, Platform, ActivityIndicator, Image,
  ImageBackground, Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Speech from 'expo-speech';
import { Ionicons } from '@expo/vector-icons';
import { C, s } from './styles';
import Markdown from './Markdown';
import SplashScreen from './SplashScreen';
import SetupScreen from './SetupScreen';
import GenderScreen from './GenderScreen';
import HomeHero from './HomeHero';
import {
  getLocalReply, GREETINGS, STYLE_PROMPTS, speechOptions,
} from './personality';
import { handleCommand } from './commands';
import { micStart, micStop } from './mic';
import { downloadAll, loadAll } from './model';
import {
  DIR, MODEL_PATH, MMPROJ_PATH, WHISPER_PATH,
  SIZES, SIZE_NAMES, SYSTEM_PROMPT, HB, iconColor,
  cleanForSpeech, stopSpeech,
} from './helpers';

export default function App() {
  const [splash, setSplash] = useState(true);
  // undefined = hələ yoxlanılır, null = seçilməyib, 'male' | 'female' = seçilib
  const [gender, setGender] = useState(undefined);

  useEffect(() => {
    (async () => {
      try {
        const info = await FileSystem.getInfoAsync(DIR + 'gender.txt');
        if (info.exists) {
          const g = (
            await FileSystem.readAsStringAsync(DIR + 'gender.txt')
          ).trim();
          setGender(g === 'male' || g === 'female' ? g : null);
          return;
        }
      } catch (e) {}
      setGender(null);
    })();
  }, []);

  async function chooseGender(g) {
    try {
      await FileSystem.writeAsStringAsync(DIR + 'gender.txt', g);
    } catch (e) {}
    setGender(g);
  }

  if (splash) {
    return (
      <View style={{ flex: 1, backgroundColor: '#070B14' }}>
        <SplashScreen onFinish={() => setSplash(false)} />
      </View>
    );
  }

  if (gender === undefined) {
    return <View style={{ flex: 1, backgroundColor: '#070B14' }} />;
  }

  if (gender === null) {
    return <GenderScreen onSelect={chooseGender} />;
  }

  return <Main gender={gender} />;
}

function Main({ gender }) {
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
  const inputRef = useRef(null);

  useEffect(() => {
    (async () => {
      const old = [
        'model.gguf',
        'model3b.gguf',
        'gemma4b.gguf',
        'gemma4b-mmproj.gguf',
      ];

      for (const f of old) {
        try {
          await FileSystem.deleteAsync(DIR + f, {
            idempotent: true,
          });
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

      if (a.exists && b.exists && w.exists) {
        loadModel();
      } else {
        setStage('needModel');
      }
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

  async function speakText(text) {
    try {
      const opts = speechOptions(gender);
      let voice;

      try {
        const voices = await Speech.getAvailableVoicesAsync();
        const az = voices.filter((v) =>
          (v.language || '').toLowerCase().startsWith('az')
        );

        if (gender === 'female') {
          const f = az.find((v) =>
            /female|woman|qad[ıi]n/i.test(v.name || v.identifier || '')
          );
          if (f) voice = f.identifier;
        } else if (az.length) {
          voice = az[0].identifier;
        }
      } catch (e) {}

      Speech.speak(cleanForSpeech(text), { ...opts, voice });
    } catch (e) {}
  }

  async function clearBackground(reset = true) {
    try {
      const files = await FileSystem.readDirectoryAsync(DIR);

      for (const f of files) {
        if (f.startsWith('bg-')) {
          await FileSystem.deleteAsync(DIR + f, {
            idempotent: true,
          });
        }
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

      await FileSystem.copyAsync({
        from: r.assets[0].uri,
        to: dest,
      });

      setBgUri(dest);
    } catch (e) {
      Alert.alert('Xəta', 'Arxa fon şəklini seçmək mümkün olmadı.');
    }
  }

  async function downloadModel() {
    try {
      setStage('downloading');
      await downloadAll(setProgress);
      await loadModel();
    } catch (e) {
      setErrorText(
        'Yükləmə uğursuz oldu: ' + e.message +
        '\nİnternet bağlantısını yoxla və yenidən cəhd et.'
      );
      setStage('error');
    }
  }

  async function loadModel() {
    try {
      setStage('loading');

      const r = await loadAll();

      setVision(r.vision);
      whisperRef.current = r.whisper;
      setMicReady(!!r.whisper);
      ctxRef.current = r.ctx;

      setStage('ready');
    } catch (e) {
      setErrorText('Model yüklənmədi: ' + e.message);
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

    setPendingImage({
      uri: a.uri,
      width: a.width,
      height: a.height,
    });
  }

  async function startListening() {
    if (busy || listening || transcribing || !whisperRef.current) {
      return;
    }

    const r = await micStart();

    if (r === 'ok') {
      setListening(true);
    } else if (r === 'denied') {
      Alert.alert(
        'Mikrofon icazəsi lazımdır',
        'Telefonun ayarlarından Aze AI üçün mikrofon icazəsini aktiv et.'
      );
    } else {
      Alert.alert('Mikrofon xətası', String(r));
    }
  }

  async function stopListening() {
    if (!listening) return;

    setListening(false);
    setTranscribing(true);

    let text = '';

    try {
      const b64 = await micStop();

      if (!b64) {
        setTranscribing(false);
        Alert.alert('Səs çox qısadır', 'Bir az daha uzun danış.');
        return;
      }

      const { promise } = whisperRef.current.transcribeData(
        b64,
        { language: 'az' }
      );

      const { result } = await promise;
      text = (result || '').trim();
    } catch (e) {
      setTranscribing(false);

      Alert.alert(
        'Səs tanınmadı',
        String(e.message || e)
      );

      return;
    }

    setTranscribing(false);

    if (text) {
      send(text, true);
    } else {
      Alert.alert('Başa düşmədim', 'Yenidən danışa bilərsən.');
    }
  }

  async function send(textOverride, forceSpeak) {
    const text = (
      typeof textOverride === 'string'
        ? textOverride
        : input
    ).trim();

    if ((!text && !pendingImage) || busy || !ctxRef.current) {
      return;
    }

    if (!pendingImage) {
      const cmd = getLocalReply(text, gender) || (await handleCommand(text));

      if (cmd) {
        setInput('');

        setMessages((prev) => [
          ...prev,
          { role: 'user', content: text },
          { role: 'assistant', content: cmd },
        ]);

        if (speak || forceSpeak === true) {
          speakText(cmd);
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
        const size = picked.width >= picked.height
          ? { width: photoSize }
          : { height: photoSize };

        const out = await ImageManipulator.manipulateAsync(
          picked.uri,
          [{ resize: size }],
          {
            compress: 0.8,
            format: ImageManipulator.SaveFormat.JPEG,
          }
        );

        imgUri = out.uri;
      } catch (e) {
        imgUri = picked.uri;
      }
    }

    const userMsg = {
      role: 'user',
      content: text || 'Bu şəkli təsvir et.',
      image: imgUri,
    };

    const history = [...messages, userMsg];

    setMessages([
      ...history,
      {
        role: 'assistant',
        content: imgUri ? 'Şəkilə baxıram… 0 san' : '…',
      },
    ]);

    const recent = history.slice(-7).map((m) => {
      if (m === userMsg && m.image) {
        return {
          role: 'user',
          content: [
            {
              type: 'text',
              text: m.content + '\n\nQısa və aydın cavab ver.',
            },
            {
              type: 'image_url',
              image_url: { url: m.image },
            },
          ],
        };
      }

      return {
        role: m.role,
        content: m.image
          ? '[şəkil] ' + m.content
          : m.content,
      };
    });

    const prompt = [
      { role: 'system', content: SYSTEM_PROMPT + STYLE_PROMPTS[gender] },
      ...recent,
    ];

    let acc = '';
    let first = null;
    let count = 0;

    const started = Date.now();

    const update = (t, stats) => {
      setMessages((prev) => {
        const copy = [...prev];

        copy[copy.length - 1] = {
          role: 'assistant',
          content: t,
          stats,
        };

        return copy;
      });
    };

    let timer = null;

    if (imgUri) {
      timer = setInterval(() => {
        if (first === null) {
          update(
            'Şəkilə baxıram… ' +
            Math.round((Date.now() - started) / 1000) +
            ' san'
          );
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
      acc = acc || 'Xəta baş verdi: ' + e.message;
    }

    if (timer) clearInterval(timer);

    const end = Date.now();
    let stats = null;

    if (first !== null) {
      const firstSec = Math.round(
        ((first - started) / 1000) * 10
      ) / 10;

      const tps = count > 1
        ? Math.round(
            ((count - 1) / ((end - first) / 1000)) * 10
          ) / 10
        : 0;

      stats =
        '⏱ İlk cavab: ' + firstSec +
        ' san · sürət: ' + tps + ' token/san';
    }

    update(acc, stats);
    setBusy(false);

    if ((speak || forceSpeak === true) && acc) {
      speakText(acc);
    }
  }

  function stop() {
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
      <SetupScreen
        stage={stage}
        progress={progress}
        errorText={errorText}
        onDownload={downloadModel}
      />
    );
  }

  const Wrap = bgUri ? ImageBackground : View;

  const wrapProps = bgUri
    ? { source: { uri: bgUri }, resizeMode: 'cover' }
    : {};

  const canSend = input.trim().length > 0 || !!pendingImage;

  const hc = iconColor(s.newChat, C.accent);
  const pc = iconColor(s.photoText, C.accent);
  const sendColor = iconColor(
    busy ? s.stopText : s.sendText,
    '#fff'
  );

  return (
    <Wrap
      style={{ flex: 1, backgroundColor: C.bg }}
      {...wrapProps}
    >
      {bgUri ? (
        <View style={s.shade} pointerEvents="none" />
      ) : null}

      <KeyboardAvoidingView
        style={s.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <StatusBar style="light" />

        <View style={s.headerRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Image
              source={require('./logo.png')}
              style={{ width: 44, height: 44, borderRadius: 12, marginRight: 10 }}
            />
            <View>
              <Text style={s.header}>Aze AI</Text>
              <Text style={{ color: '#9DB4C6', fontSize: 12 }}>
                Azərbaycan dilində süni intellekt
              </Text>
            </View>
          </View>

          <View style={[s.headerBtns, { alignItems: 'center' }]}>
            <TouchableOpacity
              style={HB}
              onPress={toggleSpeak}
            >
              <Ionicons
                name={speak ? 'volume-high' : 'volume-mute'}
                size={22}
                color={hc}
              />
            </TouchableOpacity>

            {bgUri ? (
              <TouchableOpacity
                style={HB}
                onPress={() => clearBackground()}
              >
                <Ionicons
                  name="refresh"
                  size={22}
                  color={hc}
                />
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={HB}
              onPress={pickBackground}
            >
              <Ionicons
                name="color-palette-outline"
                size={22}
                color={hc}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={HB}
              onPress={newChat}
            >
              <Ionicons
                name="create-outline"
                size={22}
                color={hc}
              />
            </TouchableOpacity>
          </View>
        </View>

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={{ padding: 12 }}
          onContentSizeChange={() =>
            listRef.current?.scrollToEnd({
              animated: !busy,
            })
          }
          ListEmptyComponent={
            <HomeHero
              gender={gender}
              micReady={micReady}
              onChat={() => inputRef.current?.focus()}
              onVoice={startListening}
            />
          }
          renderItem={({ item, index }) => {
            const streaming =
              busy &&
              index === messages.length - 1 &&
              item.role === 'assistant';

            return (
              <View
                style={[
                  s.bubble,
                  item.role === 'user' ? s.user : s.bot,
                ]}
              >
                {item.image ? (
                  <Image
                    source={{ uri: item.image }}
                    style={s.img}
                  />
                ) : null}

                {item.role === 'user' ? (
                  <Text style={s.userText}>
                    {item.content}
                  </Text>
                ) : (
                  <Markdown
                    text={item.content + (streaming ? ' ▍' : '')}
                  />
                )}

                {item.stats ? (
                  <Text style={s.stats}>{item.stats}</Text>
                ) : null}
              </View>
            );
          }}
        />

        <View style={s.inputArea}>
          {pendingImage ? (
            <View style={s.previewWrap}>
              <View>
                <Image
                  source={{ uri: pendingImage.uri }}
                  style={s.thumb}
                />

                <TouchableOpacity
                  style={s.thumbX}
                  onPress={() => setPendingImage(null)}
                >
                  <Ionicons
                    name="close"
                    size={14}
                    color={iconColor(s.thumbXText, '#fff')}
                  />
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {listening || transcribing ? (
            <View style={s.chip}>
              <Text style={s.chipText}>
                {listening
                  ? 'Dinləyirəm… Bitirəndə dayandır düyməsinə bas.'
                  : 'Dediklərini tanıyıram…'}
              </Text>
            </View>
          ) : null}

          {vision ? (
            <TouchableOpacity
              style={s.chip}
              onPress={cycleSize}
            >
              <Text style={s.chipText}>
                Şəkil ölçüsü: {photoSize} ({SIZE_NAMES[photoSize]})
              </Text>
            </TouchableOpacity>
          ) : null}

          <View style={s.inputRow}>
            <View style={[s.pill, focused && s.pillFocus]}>
              {vision ? (
                <TouchableOpacity
                  style={s.photoBtn}
                  onPress={pickImage}
                >
                  <Ionicons
                    name="image-outline"
                    size={24}
                    color={pc}
                  />
                </TouchableOpacity>
              ) : null}

              {micReady ? (
                <TouchableOpacity
                  style={s.photoBtn}
                  onPress={
                    listening ? stopListening : startListening
                  }
                  disabled={busy || transcribing}
                >
                  {transcribing ? (
                    <ActivityIndicator size="small" color={pc} />
                  ) : (
                    <Ionicons
                      name={
                        listening
                          ? 'stop-circle'
                          : 'mic-outline'
                      }
                      size={24}
                      color={listening ? '#FF4D4F' : pc}
                    />
                  )}
                </TouchableOpacity>
              ) : null}

              <TextInput
                ref={inputRef}
                style={s.input}
                value={input}
                onChangeText={setInput}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder="Mesajını yaz..."
                placeholderTextColor="#6F8798"
                multiline
              />
            </View>

            <TouchableOpacity
              style={[s.send, !busy && !canSend && s.sendOff]}
              onPress={() => (busy ? stop() : send())}
            >
              <Ionicons
                name={busy ? 'stop' : 'arrow-up'}
                size={busy ? 18 : 22}
                color={sendColor}
              />
            </TouchableOpacity>
          </View>
        </View>
      </Keyboar
