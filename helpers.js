import { Platform, PermissionsAndroid, StyleSheet } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Speech from 'expo-speech';

export const BASE = 'https://huggingface.co/ggml-org/Qwen2.5-VL-3B-Instruct-GGUF/resolve/main/';
export const MODEL_URL = BASE + 'Qwen2.5-VL-3B-Instruct-Q4_K_M.gguf';
export const MMPROJ_URL = BASE + 'mmproj-Qwen2.5-VL-3B-Instruct-Q8_0.gguf';
export const WHISPER_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin';
export const DIR = FileSystem.documentDirectory;
export const MODEL_PATH = DIR + 'qwenvl3b.gguf';
export const MMPROJ_PATH = DIR + 'qwenvl3b-mmproj.gguf';
export const WHISPER_PATH = DIR + 'whisper-small.bin';
export const SIZES = [224, 336, 448];
export const SIZE_NAMES = { 224: 'sürətli', 336: 'orta', 448: 'ətraflı' };

export const SYSTEM_PROMPT = 'Sən Aze AI adlı köməkçisən. Azərbaycan dilində danış. Heç vaxt emoji və ya smayl işlətmə.';

// Cavablarda emoji qalmasın
export function stripEmoji(t) {
  return String(t)
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[ \t]{2,}/g, ' ');
}

export const HB = { paddingHorizontal: 9, paddingVertical: 4 };
export const iconColor = (st, fb) => StyleSheet.flatten(st)?.color || fb;

// Sesli okuma için metni temizler (markdown, emoji, kod blokları)
export function cleanForSpeech(t) {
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

export function stopSpeech() {
  try {
    Speech.stop();
  } catch (e) {}
}

export async function askMic() {
  if (Platform.OS !== 'android') return true;
  try {
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    return r === PermissionsAndroid.RESULTS.GRANTED;
  } catch (e) {
    return false;
  }
}

let ttsLang = null;
// Azərbaycan səsi telefonda varsa onu işlədir, yoxdursa türk səsi ilə oxuyur
export async function speakText(text) {
  try {
    if (!ttsLang) {
      ttsLang = 'tr-TR';
      try {
        const voices = await Speech.getAvailableVoicesAsync();
        const v = voices.find((x) => String(x.language).toLowerCase().startsWith('az'));
        if (v) ttsLang = v.language;
      } catch (e) {}
    }
    Speech.speak(cleanForSpeech(text), { language: ttsLang });
  } catch (e) {}
  }

