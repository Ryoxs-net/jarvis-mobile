import React, { useEffect, useRef, useState } from 'react';
import {
  SafeAreaView, View, Text, TextInput, TouchableOpacity, FlatList,
  KeyboardAvoidingView, Platform, StatusBar, ActivityIndicator, Image,
  StyleSheet, Animated, Easing, ScrollView, Modal, Pressable,
} from 'react-native';
import * as Speech from 'expo-speech';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { downloadAll, loadAll } from './model';
import { quickReply } from './quick';
import {
  loadProfile, saveProfile, funnyReply, buildSystemPrompt,
  learnNote, loadNotes, clearNotes, loadChats, saveChats,
  answerFromNotes, listTopics,
} from './persona';
import { findFacts } from './bilik';
import { solveGeometry } from './geo';
import { handleCommand } from './commands';
import MapScreen from './MapScreen';
import { SIZES, SIZE_NAMES, stopSpeech, speakText, stripEmoji } from './helpers';
import { C, VoiceOrb, FadeIn, Pop, DRAWER_W, Aurora } from './ui';
import { s } from './styles';

const TEST_HINT =
  ' Şəkildə test sualları ola bilər. Hər sualı oxu və cavabı qısa yaz, məsələn "1) B". Oxuya bilmədiyin və ya əmin olmadığın sualı "əmin deyiləm" yaz, təxmin etmə.';

const TABS = [
  { name: 'Sadə', hint: '' },
  { name: 'Yaradıcı', hint: ' Yaradıcı, maraqlı və canlı cavab ver.' },
  { name: 'Məntiqi', hint: ' Məntiqlə, addım-addım düşün və dəqiq cavab ver.' },
];
// [ikon, ad, yazı sahəsinə düşən mətn, ikon rəngi]; mətn null olsa qalereya açılır
const SUGG = [
  ['sparkles', 'Mətn yaz', 'Mətn yaz: ', '#34D6C0'],
  ['code-slash', 'Kod analizi', 'Kod analizi: ', '#7C6BFF'],
  ['image-outline', 'Şəkil oxu', null, '#F5B84B'],
  ['language', 'Tərcümə et', 'Tərcümə et: ', '#6BA8FF'],
];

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
  const [tab, setTab] = useState(0);
  const [showMap, setShowMap] = useState(false);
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
    stopSpeech();
    speakText(t);
  }

  function speakOne(t) {
    stopSpeech();
    speakText(t);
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
    setMessages((m) => [...m, { id: Date.now() + 'm', role: 'assistant', text: 'Mikrofon tezliklə qoşulacaq.' }]);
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

    const show = (t0) =>
      setMessages((m) => {
        const t = stripEmoji(t0);
        const has = m.some((x) => x.id === aiId);
        return has
          ? m.map((x) => (x.id === aiId ? { ...x, text: t } : x))
          : [...m, { id: aiId, role: 'assistant', text: t }];
      });

    // 1) Modelsiz cavablar: alarm, xatırladıcı, yadda saxla, salam, saat, tarix, hesablama, öyrədilən zarafatlar
    if (!img) {
      const lt = text.toLowerCase();
      const wantsMap =
        (/(xəritə|xerite|harita|\bmap\b)/.test(lt) && /(aç|göstər|göster|bax)/.test(lt)) ||
        /(harada\w*|hardayam|hardayım|neredeyim)/.test(lt) && /(mən|men|ben|yerim)/.test(lt);
      if (wantsMap) {
        const t = 'Xəritəni açıram.';
        show(t);
        say(t);
        setShowMap(true);
        return;
      }
      const cmd = await handleCommand(text);
      if (cmd) {
        show(cmd);
        say(cmd);
        return;
      }
      const learned = await learnNote(text);
      if (learned) {
        setNoteCount((await loadNotes()).length);
        show(learned);
        say(learned);
        return;
      }
      const prevUser = [...messages].reverse().find((m) => m.role === 'user' && !m.image);
      let fast = solveGeometry(text, prevUser ? prevUser.text : '');
      if (!fast) fast = await listTopics(text);
      if (!fast) {
        const kb = await answerFromNotes(text);
        fast = kb.direct;
      }
      if (!fast) fast = quickReply(text);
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
      const kb = await answerFromNotes(userText);
      const notes = kb.context;
      const facts = findFacts(userText);
      const sys =
        buildSystemPrompt(profile, notes) +
        (facts.length ? ' Dəqiq məlumat: ' + facts.join(' ') : '') +
        (img ? TEST_HINT : '') +
        TABS[tab].hint;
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

  function wipeChats() {
    commitChats([]);
    chatIdRef.current = null;
    setMessages([]);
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
      <View style={s.card}>
        <Aurora />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Başlıq */}
          <View style={s.header}>
            <View style={s.logoBox}>
              <MaterialCommunityIcons name="brain" size={28} color={C.teal} />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={s.title}>AZE AI</Text>
                <View style={s.activeBadge}>
                  <View style={s.activeDot} />
                  <Text style={s.activeText}>Aktiv</Text>
                </View>
              </View>
              <Text style={s.subtitle}>AI Köməkçi · internetsiz</Text>
            </View>
            <TouchableOpacity style={s.hBtn} onPress={() => setShowMap(true)}>
              <Ionicons name="map-outline" size={22} color={C.text} />
            </TouchableOpacity>
            <TouchableOpacity style={s.hBtn} onPress={openDrawer}>
              <Ionicons name="time-outline" size={23} color={C.text} />
            </TouchableOpacity>
            <TouchableOpacity style={s.hBtn} onPress={() => setShowSettings(true)}>
              <Ionicons name="settings-outline" size={22} color={C.text} />
            </TouchableOpacity>
          </View>

          <View style={s.tabsRow}>
            <View style={s.tabs}>
              {TABS.map((tb, i) => (
                <TouchableOpacity key={tb.name} style={[s.tab, tab === i && s.tabOn]} onPress={() => setTab(i)}>
                  <Text style={[s.tabText, tab === i && s.tabTextOn]}>{tb.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={s.newChatBtn} onPress={newChat}>
              <Ionicons name="create-outline" size={20} color={C.text} />
            </TouchableOpacity>
          </View>

          {/* Əsas hissə */}
          {empty ? (
            <ScrollView contentContainerStyle={s.empty} keyboardShouldPersistTaps="handled">
              <FadeIn>
                <View style={s.greetCard}>
                  <Text style={s.hello}>Salam, necə kömək edə bilərəm?</Text>
                  <View style={s.chips}>
                    {SUGG.map(([icon, label, text, color]) => (
                      <TouchableOpacity
                        key={label}
                        style={s.sugg}
                        onPress={() => {
                          if (text === null) {
                            pickPhoto(false);
                            return;
                          }
                          setInput(text);
                          inputRef.current?.focus();
                        }}
                      >
                        <Ionicons name={icon} size={16} color={color} />
                        <Text style={s.suggText}>{label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <Text style={s.hint}>
                  İnternetsiz işləyir · söhbətlər telefonunda qalır{'\n'}Nəyi yadda saxlamağımı istəsən "yadda saxla" yaz.
                </Text>
              </FadeIn>
            </ScrollView>
          ) : (
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(i) => i.id}
              contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 }}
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
                    <View style={s.aiCard}>
                      <View style={s.aiHead}>
                        <View style={s.aiLogo}>
                          <MaterialCommunityIcons name="brain" size={17} color={C.teal} />
                        </View>
                        <Text style={s.aiName}>AZE AI</Text>
                        {item.text !== '...' && (
                          <TouchableOpacity style={s.speakBtn} onPress={() => speakOne(item.text)}>
                            <Ionicons name="volume-high-outline" size={19} color={C.muted} />
                          </TouchableOpacity>
                        )}
                      </View>
                      <Text style={s.aiText} selectable>{item.text}</Text>
                    </View>
                  </View>
                );
              }}
              ListFooterComponent={
                busy ? (
                  <View style={{ alignItems: 'flex-start', paddingLeft: 6 }}>
                    <VoiceOrb size={30} active />
                  </View>
                ) : null
              }
            />
          )}

          {photo && (
            <View style={s.preview}>
              <Image source={{ uri: photo }} style={s.thumb} />
              <TouchableOpacity onPress={() => setPhoto(null)}>
                <Text style={s.muted}>Şəkli sil</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Mesaj sahəsi */}
          <View style={s.composerArea}>
            <View style={s.composer}>
              <TextInput
                ref={inputRef}
                value={input}
                onChangeText={setInput}
                placeholder="Aze AI-dan soruşun..."
                placeholderTextColor={C.muted}
                style={s.input}
                multiline
                editable={!busy}
              />
              <View style={s.toolRow}>
                <TouchableOpacity style={s.toolBtn} onPress={onMic}>
                  <Ionicons name="mic-outline" size={23} color={C.muted} />
                </TouchableOpacity>
                <TouchableOpacity style={s.toolBtn} onPress={() => pickPhoto(false)}>
                  <Ionicons name="add-circle-outline" size={24} color={C.muted} />
                </TouchableOpacity>
                <TouchableOpacity style={s.toolBtn} onPress={() => pickPhoto(true)}>
                  <Ionicons name="camera-outline" size={23} color={C.muted} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.send, (busy || (!input.trim() && !photo)) && { opacity: 0.4 }]}
                  onPress={send}
                  disabled={busy || (!input.trim() && !photo)}
                >
                  <Ionicons name="send" size={18} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>
            <Text style={s.footer}>Aze AI cavabları səhv edə bilər · Vacib məlumatları yoxla</Text>
          </View>
        </KeyboardAvoidingView>
      </View>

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
                    <Ionicons name="close" size={18} color={C.muted} />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity
   
