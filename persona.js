import * as FileSystem from 'expo-file-system';
import { DIR } from './helpers';

const PROFILE = DIR + 'profile.json';
const JOKES = DIR + 'jokes.json';

const DEFAULT_JOKES = [
  {
    q: 'sən kimsən',
    a: 'Vagon Mamed, 90-larda bir elçiliyə gedəndə qapını döymürdük, qapı özü açılırdı.',
  },
];

const GREETINGS = [
  'Salam! Mən Aze AI-yam. Sənə necə kömək edə bilərəm?',
  'Salam qaqa! Aze AI xidmətindədir 😎',
  'Hə, danış, qulağım səndədir. Həm də internetsiz 😄',
  'Aze AI hazırdır. Sual ver, zarafat elə, nə istəyirsən.',
];

export const pickGreeting = () => GREETINGS[Math.floor(Math.random() * GREETINGS.length)];

async function readJson(path, fallback) {
  try {
    const info = await FileSystem.getInfoAsync(path);
    if (!info.exists) return fallback;
    return JSON.parse(await FileSystem.readAsStringAsync(path));
  } catch (e) {
    return fallback;
  }
}

async function writeJson(path, data) {
  try {
    await FileSystem.writeAsStringAsync(path, JSON.stringify(data));
  } catch (e) {}
}

export const loadProfile = () => readJson(PROFILE, { gender: null, mode: 'funny' });
export const saveProfile = (p) => writeJson(PROFILE, p);

function norm(t) {
  return String(t)
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/[.,!?;:"'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// "öyrət: sən kimsən = cavab" yazsan Aze AI yadda saxlayır, sonra həmin cümləyə o cavabı verir
export async function funnyReply(text) {
  const m = String(text).match(/^\s*öyrət\s*:?\s*(.+?)\s*(?:=>|->|=)\s*(.+)$/i);
  if (m) {
    const jokes = await readJson(JOKES, []);
    jokes.push({ q: norm(m[1]), a: m[2].trim() });
    await writeJson(JOKES, jokes);
    return 'Yadda saxladım 😄 İndi kimsə "' + m[1].trim() + '" desə, cavabım hazırdır.';
  }
  const t = norm(text);
  if (!t) return null;
  const all = [...DEFAULT_JOKES, ...(await readJson(JOKES, []))];
  for (let i = all.length - 1; i >= 0; i--) {
    const q = norm(all[i].q);
    if (q.length >= 4 && t.includes(q)) return all[i].a;
  }
  return null;
}

export function buildSystemPrompt(p) {
  const who =
    p.gender === 'qiz'
      ? 'İstifadəçi qızdır, ona "bacı" deyə müraciət edə bilərsən.'
      : p.gender === 'oglan'
      ? 'İstifadəçi oğlandır, ona "qaqa" ya da "qardaş" deyə müraciət edə bilərsən.'
      : '';
  const style =
    p.mode === 'serious'
      ? 'Ciddi, qısa və dəqiq cavab ver, zarafat etmə.'
      : 'Zarafatcıl, səmimi və canlı danış, arabir yüngül zarafat et, amma hər cavabda zarafat etmə. Heç kəsi təhqir etmə.';
  return (
    'Sən Aze AI adlı köməkçisən. Azərbaycan dilində danış, istifadəçi başqa dildə yazarsa həmin dildə cavab ver. ' +
    who + ' ' + style +
    ' Cavablar qısa (2-4 cümlə) və dəqiq olsun. Əmin olmadığın şeyi heç vaxt uydurma, bilmirsənsə "dəqiq bilmirəm" de. Tarix, rəqəm və adları yalnız əmin olanda yaz.'
  );
}
  
