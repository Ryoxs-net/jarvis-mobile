import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'aze_memory_v2';
const TRIGGER = /yadda\s*saxla(y[ıi]n)?/i;
const STOP = ['menim', 'senin', 'nedir', 'hansi', 'necedir', 'haqqinda', 'mene', 'dediyim', 'bilirsen'];

const norm = (s) =>
  s.toLowerCase()
    .replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/ö/g, 'o')
    .replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g');

// Mesajda "yadda saxla" varsa true
export const isSaveCommand = (text) => TRIGGER.test(text);

export async function loadMemory() {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) || '[]');
  } catch (e) {
    return [];
  }
}

// "yadda saxla" sözünü kəsib qalanını olduğu kimi saxlayır
export async function saveFromMessage(text) {
  const fact = text
    .replace(TRIGGER, '')
    .replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '')
    .trim();
  if (!fact) return null;
  const list = await loadMemory();
  if (!list.includes(fact)) list.push(fact);
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
  return fact;
}

export async function forgetAll() {
  await AsyncStorage.removeItem(KEY);
}

// Modelə verilən prompt-un əvvəlinə əlavə et
export async function memoryPrompt() {
  const list = await loadMemory();
  if (!list.length) return '';
  return (
    'İstifadəçinin sənə öyrətdikləri (bunları dəqiq bil):\n' +
    list.map((f) => '- ' + f).join('\n') +
    '\n\n'
  );
}

// Yadda saxlanan məlumat sualı cavablandırırsa, hazır cavab qaytarır, yoxsa null
export async function answerFromMemory(question) {
  const list = await loadMemory();
  if (!list.length) return null;
  const q = norm(question);

  // "mən kiməm", "adım nədir"
  if (/kimem|adim\s*nedir|adimi\s*bilirsen/.test(q)) {
    for (const fact of list) {
      const m = norm(fact).match(/adim\w*\s+(\S+)/);
      if (m) {
        const name = m[1].charAt(0).toUpperCase() + m[1].slice(1);
        return `Sənin adın ${name} 😊`;
      }
    }
  }

  // ümumi axtarış: sözlərin ilk 4 hərfi üst-üstə düşürsə
  const words = q.split(/\W+/).filter((w) => w.length >= 4 && !STOP.includes(w));
  let best = null;
  let bestScore = 0;
  for (const fact of list) {
    const fw = norm(fact).split(/\W+/).map((w) => w.slice(0, 4));
    const score = words.filter((w) => fw.includes(w.slice(0, 4))).length;
    if (score > bestScore) {
      bestScore = score;
      best = fact;
    }
  }
  return best ? `Sən mənə belə öyrətmişdin: ${best}` : null;
  }
             
