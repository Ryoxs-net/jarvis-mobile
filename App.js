
import React, { useState, useRef, useEffect } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';

// SERVERIN HTTPS UNVANINI BURAYA YAZ
const AI_SERVER_URL = 'https://SENIN-SERVER-UNVANIN';

const COLORS = {
  bg: '#0D1B26',
  panel: '#182D3B',
  bubble: '#1B3342',
  gold: '#F4BF4F',
  white: '#F4F6FA',
  muted: '#93A7B5',
  border: '#DDAF43',
};

const MODES = {
  normal: 'normal',
  zarafatcıl: 'zarafatcıl',
  ciddi: 'ciddi',
};

export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState(MODES.normal);
  const [modeVisible, setModeVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  const listRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages, loading]);

  async function sendMessage() {
    const question = input.trim();

    if (!question || loading) return;

    if (
      AI_SERVER_URL.includes('SENIN-SERVER-UNVANIN')
    ) {
      Alert.alert(
        'Server qoşulmayıb',
        'Əvvəlcə AI_SERVER_URL hissəsinə AI serverinin HTTPS ünvanını yaz.'
      );
      return;
    }

    const userMessage = {
      id: `${Date.now()}-user`,
      role: 'user',
      text: question,
    };

    const updatedMessages = [...messages, userMessage];

    setMessages(updatedMessages);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch(
        `${AI_SERVER_URL}/chat`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            mode,
            messages: updatedMessages
              .slice(-12)
              .map(message => ({
                role: message.role,
                content: message.text,
              })),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || 'AI serverində xəta baş verdi.'
        );
      }

      if (!data.answer) {
        throw new Error('AI boş cavab göndərdi.');
      }

      setMessages(previous => [
        ...previous,
        {
          id: `${Date.now()}-ai`,
          role: 'assistant',
          text: data.answer,
        },
      ]);
    } catch (error) {
      setMessages(previous => [
        ...previous,
        {
          id: `${Date.now()}-error`,
          role: 'assistant',
          text:
            'AI ilə əlaqə qurulmadı. İnterneti və server ünvanını yoxla.\n\n' +
            error.message,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function newChat() {
    if (loading) return;

    setMessages([]);
    setInput('');
  }

  function renderMessage({ item }) {
    const isUser = item.role === 'user';

    return (
      <View
        style={[
          styles.messageRow,
          isUser ? styles.userRow : styles.aiRow,
        ]}
      >
        <View
          style={[
            styles.bubble,
            isUser ? styles.userBubble : styles.aiBubble,
          ]}
        >
          <Text style={styles.messageText}>
            {item.text}
          </Text>

          <Text style={styles.messageMeta}>
            {isUser ? 'Sən' : 'Aze AI'}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar
        backgroundColor={COLORS.bg}
        barStyle="light-content"
      />

      <KeyboardAvoidingView
        style={styles.container}
        behavior={
          Platform.OS === 'ios' ? 'padding' : undefined
        }
      >
        {/* BAŞLIQ */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={newChat}
            style={styles.brand}
          >
            <Text style={styles.brandTitle}>Aze AI</Text>
            <Text style={styles.brandSubtitle}>
              Süni intellekt köməkçin
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => setModeVisible(!modeVisible)}
          >
            <Text style={styles.headerIcon}>☻</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => setModeVisible(!modeVisible)}
          >
            <Text style={styles.headerIcon}>⚙</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerButton}
            onPress={newChat}
          >
            <Text style={styles.headerIcon}>＋</Text>
          </TouchableOpacity>
        </View>

        {/* ŞƏXSİYYƏT REJİMLƏRİ */}
        {modeVisible && (
          <View style={styles.modePanel}>
            {[
              ['normal', '😊 Normal'],
              ['zarafatcıl', '😎 Zarafatcıl'],
              ['ciddi', '🎯 Ciddi'],
            ].map(([value, label]) => (
              <TouchableOpacity
                key={value}
                style={[
                  styles.modeButton,
                  mode === value && styles.selectedMode,
                ]}
                onPress={() => {
                  setMode(value);
                  setModeVisible(false);
                }}
              >
                <Text style={styles.modeText}>
                  {label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ƏSAS SÖHBƏT */}
        {messages.length === 0 ? (
          <View style={styles.welcome}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>A</Text>
            </View>

            <Text style={styles.welcomeTitle}>
              Aze AI
            </Text>

            <Text style={styles.welcomeDescription}>
              Salam! Mənə istədiyin sualı ver.
            </Text>

            <TouchableOpacity
              style={styles.suggestion}
              onPress={() =>
                setInput('Özünü təqdim et')
              }
            >
              <Text style={styles.suggestionText}>
                Özünü təqdim et
              </Text>
              <Text style={styles.gold}>↗</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.suggestion}
              onPress={() =>
                setInput('Mənə maraqlı bir şey öyrət')
              }
            >
              <Text style={styles.suggestionText}>
                Mənə maraqlı bir şey öyrət
              </Text>
              <Text style={styles.gold}>↗</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.messages}
            keyboardShouldPersistTaps="handled"
          />
        )}

        {loading && (
          <View style={styles.loading}>
            <ActivityIndicator
              color={COLORS.gold}
              size="small"
            />
            <Text style={styles.loadingText}>
              Aze AI düşünür...
            </Text>
          </View>
        )}

        {/* MESAJ YAZMA SAHƏSİ */}
        <View style={styles.composerArea}>
          <View style={styles.composer}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Aze AI-yə yaz..."
              placeholderTextColor={COLORS.muted}
              style={styles.input}
              multiline
              maxLength={8000}
              editable={!loading}
            />

            <TouchableOpacity
              style={[
                styles.sendButton,
                (!input.trim() || loading) &&
                  styles.disabledButton,
              ]}
              onPress={sendMessage}
              disabled={!input.trim() || loading}
            >
              <Text style={styles.sendIcon}>↑</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.footer}>
            Aze AI • AI rejimi
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  header: {
    height: 76,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#243746',
  },

  brand: {
    flex: 1,
  },

  brandTitle: {
    color: COLORS.gold,
    fontSize: 25,
    fontWeight: '900',
  },

  brandSubtitle: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 3,
  },

  headerButton: {
    width: 38,
    height: 40,
    marginLeft: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerIcon: {
    color: COLORS.white,
    fontSize: 24,
  },

  modePanel: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 10,
    gap: 8,
    backgroundColor: COLORS.panel,
  },

  modeButton: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 18,
    backgroundColor: '#243746',
  },

  selectedMode: {
    borderWidth: 1,
    borderColor: COLORS.gold,
  },

  modeText: {
    color: COLORS.white,
    fontSize: 12,
  },

  welcome: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },

  logo: {
    width: 78,
    height: 78,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
    backgroundColor: COLORS.panel,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },

  logoText: {
    fontSize: 45,
    fontWeight: '900',
    color: COLORS.gold,
  },

  welcomeTitle: {
    fontSize: 29,
    fontWeight: '900',
    color: COLORS.gold,
  },

  welcomeDescription: {
    color: COLORS.muted,
    marginTop: 10,
    marginBottom: 26,
    textAlign: 'center',
  },

  suggestion: {
    width: '100%',
    minHeight: 49,
    borderRadius: 14,
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: '#2B4250',
    marginBottom: 10,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  suggestionText: {
    color: COLORS.white,
    fontSize: 14,
  },

  gold: {
    color: COLORS.gold,
    fontSize: 20,
  },

  messages: {
    padding: 14,
    paddingTop: 20,
    paddingBottom: 20,
  },

  messageRow: {
    flexDirection: 'row',
    marginBottom: 15,
  },

  userRow: {
    justifyContent: 'flex-end',
  },

  aiRow: {
    justifyContent: 'flex-start',
  },

  bubble: {
    maxWidth: '88%',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 17,
  },

  userBubble: {
    backgroundColor: COLORS.gold,
    borderBottomRightRadius: 4,
  },

  aiBubble: {
    backgroundColor: COLORS.bubble,
    borderBottomLeftRadius: 4,
  },

  messageText: {
    color: COLORS.white,
    fontSize: 15,
    lineHeight: 23,
  },

  messageMeta: {
    color: '#A8B8C5',
    fontSize: 10,
    marginTop: 7,
  },

  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },

  loadingText: {
    color: COLORS.muted,
    fontSize: 12,
  },

  composerArea: {
    paddingHorizontal: 13,
    paddingTop: 11,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: '#243746',
  },

  composer: {
    minHeight: 57,
    maxHeight: 140,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 15,
    paddingRight: 7,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
    backgroundColor: COLORS.panel,
  },

  input: {
    flex: 1,
    color: COLORS.white,
    fontSize: 15,
    maxHeight: 115,
    paddingVertical: 12,
  },

  sendButton: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },

  disabledButton: {
    opacity: 0.45,
  },

  sendIcon: {
    fontSize: 28,
    color: COLORS.bg,
    fontWeight: '800',
    marginTop: -3,
  },

  footer: {
    textAlign: 'center',
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 8,
  },
});
        
