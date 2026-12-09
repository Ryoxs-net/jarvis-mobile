import * as FileSystem from 'expo-file-system';
import { DIR } from './helpers';

const PROFILE = DIR + 'profile.json';
const JOKES = DIR + 'jokes.json';
const NOTES = DIR + 'notes.json';
const CHATS = DIR + 'chats.json';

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

// ---------- Söhbət tarixçəsi ----------
export const loadChats = () => readJson(CHATS, []);
export const saveChats = (c) => writeJson(CHATS, c);

// ---------- Daimi yaddaş ("yadda saxla") ----------
export const loadNotes = () => readJson(NOTES, []);
export const clearNotes = () => writeJson(NOTES, []);

// Mesaj "yadda saxla" ilə bitirsə, mətni daimi yaddaşa yazır.
// Nəticə: cavab mətni, ya da null (bu, yadda saxlama mesajı deyil).
export async function learnNote(text) {
  const t = String(text);
  const atStart = /^\s*yadda\s+saxla\b[\s.!:,;-]*/i;
  const atEnd = /[\s,.;:!-]*yadda\s+saxla[\s.!]*$/i;
  let body = null;
  if (atStart.test(t)) body = t.replace(atStart, '');
  else if (atEnd.test(t)) body = t.replace(atEnd, '');
  if (body === null) return null;
  body = body.trim();
  if (!body) return null;
  const notes = await readJson(NOTES, []);
  notes.push(body);
  await writeJson(NOTES, notes);
  return 'Yadda saxladım ✅ Bundan sonra bütün söhbətlərdə bilirəm.';
}

// Yaddaş çox böyüməsin deyə ən yeni qeydlərdən başlayıb ~3000 simvol götürür
function notesText(notes) {
  let out = '';
  for (let i = notes.length - 1; i >= 0; i--) {
    const n = String(notes[i]);
    if ((out + n).length > 3000) break;
    out = n + '\n---\n' + out;
  }
  return out.trim();
}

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

export function buildSystemPrompt(p, notes = []) {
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
  const memory = notes.length
    ? ' Aşağıda istifadəçinin sənə öyrətdiyi qeydlər var. Sual bu qeydlərə aiddirsə, onlardan istifadə et və həlli addım-addım göstər:\n' +
      notesText(notes) +
      '\n'
    : '';
  return (
    'Sən Aze AI adlı köməkçisən. Azərbaycan dilində danış, istifadəçi başqa dildə yazarsa həmin dildə cavab ver. ' +
    who + ' ' + style +
    ' Cavablar qısa (2-4 cümlə) və dəqiq olsun. Əmin olmadığın şeyi heç vaxt uydurma, bilmirsənsə "dəqiq bilmirəm" de. Tarix, rəqəm və adları yalnız əmin olanda yaz.' +
    memory
  );
}
