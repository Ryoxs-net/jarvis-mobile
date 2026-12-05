import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as FileSystem from 'expo-file-system';
import { initLlama } from 'llama.rn';

//const MODEL_URL =
  //'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf';
//const MODEL_PATH = FileSystem.documentDirectory + 'model.gguf';
const MODEL_URL =
  'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf';
const MODEL_PATH = FileSystem.documentDirectory + 'model3b.gguf';

const SYSTEM_PROMPT =
  'Sen Jarvis adlı yardımsever bir asistansın. Kullanıcı hangi dilde yazarsa o dilde, kısa ve net cevap ver.';

export default function App() {
  const [stage, setStage] = useState('checking');
  const [progress, setProgress] = useState(0);
  const [errorText, setErrorText] = useState('');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const ctxRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    (async () => {
      const info = await FileSystem.getInfoAsync(MODEL_PATH);
      if (info.exists) loadModel();
      else setStage('needModel');
    })();
  }, []);

  async function downloadModel() {
    try {
      setStage('downloading');
      const tmp = MODEL_PATH + '.part';
      const dl = FileSystem.createDownloadResumable(MODEL_URL, tmp, {}, (p) =>
        setProgress(p.totalBytesWritten / p.totalBytesExpectedToWrite)
      );
      await dl.downloadAsync();
      await FileSystem.moveAsync({ from: tmp, to: MODEL_PATH });
      loadModel();
    } catch (e) {
      setErrorText('İndirme başarısız: ' + e.message + '\nİnterneti kontrol edip tekrar dene.');
      setStage('error');
    }
  }

  async function loadModel() {
    try {
      setStage('loading');
      ctxRef.current = await initLlama({
        model: MODEL_PATH.replace('file://', ''),
        n_ctx: 2048,
        n_gpu_layers: 0,
      });
      setStage('ready');
    } catch (e) {
      setErrorText('Model yüklenemedi: ' + e.message);
      setStage('error');
    }
  }

  async function send() {
    const text = input.trim();
    if (!text || busy || !ctxRef.current) return;
    setInput('');
    setBusy(true);

    const userMsg = { role: 'user', content: text };
    const history = [...messages, userMsg];
    setMessages([...history, { role: 'assistant', content: '' }]);

    const prompt = [{ role: 'system', content: SYSTEM_PROMPT }, ...history.slice(-10)];
    let acc = '';
    try {
      await ctxRef.current.completion(
        { messages: prompt, n_predict: 512, temperature: 0.7, stop: ['<|im_end|>'] },
        (d) => {
          acc += d.token;
          setMessages((prev) => {
            const copy = [...prev];
            copy[copy.length - 1] = { role: 'assistant', content: acc };
            return copy;
          });
        }
      );
    } catch (e) {
      acc = acc || 'Bir hata oldu: ' + e.message;
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = { role: 'assistant', content: acc };
        return copy;
      });
    }
    setBusy(false);
  }

  function stop() {
    ctxRef.current?.stopCompletion();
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
              İlk kurulum için yapay zekâ modelini (yaklaşık 1.1 GB) indirmen lazım. Wi-Fi'a bağlan. Bundan sonra internet gerekmez.
            </Text>
            <TouchableOpacity style={s.btn} onPress={downloadModel}>
              <Text style={s.btnText}>Modeli indir</Text>
            </TouchableOpacity>
          </>
        )}
        {stage === 'downloading' && (
          <>
            <Text style={s.info}>İndiriliyor: %{Math.round(progress * 100)}</Text>
            <View style={s.barBg}><View style={[s.barFill, { width: `${progress * 100}%` }]} /></View>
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

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      <Text style={s.header}>Jarvis</Text>
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={{ padding: 12 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={<Text style={s.empty}>Bir şey sor. İnternet kapalıyken de çalışırım.</Text>}
        renderItem={({ item }) => (
          <View style={[s.bubble, item.role === 'user' ? s.user : s.bot]}>
            <Text style={item.role === 'user' ? s.userText : s.botText}>
              {item.content || '…'}
            </Text>
          </View>
        )}
      />
      <View style={s.inputRow}>
        <TextInput
          style={s.input}
          value={input}
          onChangeText={setInput}
          placeholder="Mesaj yaz…"
          placeholderTextColor="#6F8798"
          multiline
        />
        <TouchableOpacity style={s.send} onPress={busy ? stop : send}>
          <Text style={s.sendText}>{busy ? 'Dur' : 'Gönder'}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const C = { bg: '#0F1E28', panel: '#183040', accent: '#F2B84B', text: '#E6EEF3' };

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingTop: 40 },
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { color: C.accent, fontSize: 30, fontWeight: '700', marginBottom: 16 },
  info: { color: C.text, fontSize: 16, textAlign: 'center', marginVertical: 14, lineHeight: 22 },
  btn: { backgroundColor: C.accent, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
  btnText: { color: '#1A1203', fontSize: 16, fontWeight: '700' },
  barBg: { width: '100%', height: 8, backgroundColor: C.panel, borderRadius: 4 },
  barFill: { height: 8, backgroundColor: C.accent, borderRadius: 4 },
  header: { color: C.accent, fontSize: 22, fontWeight: '700', paddingHorizontal: 16, paddingBottom: 8 },
  empty: { color: '#6F8798', textAlign: 'center', marginTop: 80, fontSize: 16 },
  bubble: { maxWidth: '85%', padding: 12, borderRadius: 14, marginBottom: 8 },
  user: { alignSelf: 'flex-end', backgroundColor: C.accent },
  bot: { alignSelf: 'flex-start', backgroundColor: C.panel },
  userText: { color: '#1A1203', fontSize: 16 },
  botText: { color: C.text, fontSize: 16, lineHeight: 22 },
  inputRow: { flexDirection: 'row', padding: 10, alignItems: 'flex-end' },
  input: { flex: 1, backgroundColor: C.panel, color: C.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, maxHeight: 120, fontSize: 16 },
  send: { marginLeft: 8, backgroundColor: C.accent, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 },
  sendText: { color: '#1A1203', fontWeight: '700' },
});
