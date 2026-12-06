import LiveAudioStream from '@fugood/react-native-audio-pcm-stream';
import { Buffer } from 'buffer';
import { askMic, stopSpeech } from './helpers';

let ready = false;
let recording = false;
let chunks = [];

function init() {
  if (ready) return;
  ready = true;
  LiveAudioStream.init({
    sampleRate: 16000,
    channels: 1,
    bitsPerSample: 16,
    audioSource: 6,
    bufferSize: 16 * 1024,
  });
  LiveAudioStream.on('data', (data) => {
    if (!recording) return;
    try {
      chunks.push(new Uint8Array(Buffer.from(data, 'base64')));
    } catch (e) {}
  });
}

// Dönen değer: 'ok', 'denied' ya da hata metni
export async function micStart() {
  stopSpeech();
  if (!(await askMic())) return 'denied';
  try {
    init();
    chunks = [];
    recording = true;
    LiveAudioStream.start();
    return 'ok';
  } catch (e) {
    recording = false;
    return String(e.message || e);
  }
}

// Kaydı bitirir, Whisper'a verilecek base64 ses döner. Çok kısaysa null
export async function micStop() {
  try {
    await LiveAudioStream.stop();
  } catch (e) {}
  recording = false;
  const parts = chunks;
  chunks = [];
  let total = 0;
  for (const c of parts) total += c.length;
  // 16 kHz, 16 bit = saniyede 32000 bayt
  if (total < 32000 * 0.6) return null;
  const all = new Uint8Array(total);
  let off = 0;
  for (const c of parts) {
    all.set(c, off);
    off += c.length;
  }
  return Buffer.from(all).toString('base64');
}
