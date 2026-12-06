import * as FileSystem from 'expo-file-system';
import { initLlama } from 'llama.rn';
import { initWhisper } from 'whisper.rn';
import {
  MODEL_URL, MMPROJ_URL, WHISPER_URL, MODEL_PATH, MMPROJ_PATH, WHISPER_PATH, SYSTEM_PROMPT,
} from './helpers';

async function downloadFile(url, path, from, to, onProgress) {
  const info = await FileSystem.getInfoAsync(path);
  if (info.exists) {
    onProgress(to);
    return;
  }
  const tmp = path + '.part';
  const dl = FileSystem.createDownloadResumable(url, tmp, {}, (p) =>
    onProgress(from + (to - from) * (p.totalBytesWritten / p.totalBytesExpectedToWrite))
  );
  await dl.downloadAsync();
  await FileSystem.moveAsync({ from: tmp, to: path });
}

export async function downloadAll(onProgress) {
  await downloadFile(MODEL_URL, MODEL_PATH, 0, 0.6, onProgress);
  await downloadFile(MMPROJ_URL, MMPROJ_PATH, 0.6, 0.8, onProgress);
  await downloadFile(WHISPER_URL, WHISPER_PATH, 0.8, 1, onProgress);
}

// Dönen değer: { ctx, vision, whisper }
export async function loadAll() {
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
  let whisper = null;
  try {
    whisper = await initWhisper({ filePath: WHISPER_PATH.replace('file://', '') });
  } catch (e) {
    whisper = null;
  }
  return { ctx, vision: !!ok, whisper };
}
