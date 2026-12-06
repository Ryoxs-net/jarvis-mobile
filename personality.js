// Aze AI – xarakter və zarafat cavabları

export const INTRO_MESSAGE = 'Bu proqram zarafatla düzəldilib 😄';

// "Sən kimsən?" sualına xüsusi cavab
export const WHO_ARE_YOU =
  'Vagon Mamed, 90-larda bir elçiliyə gedəndə qapını döymürdük, qapı özü açılırdı 💀😂';

// Başa düşmədikdə deyiləcək cümlələr (təsadüfi seçilir)
export const CONFUSED_LINES = [
  'Beynim error verdi, bir də danış 😂',
  'Sən danış, mən özümü başa düşməmiş kimi aparım 😅',
];

// Salamlama – seçilən xarakterə görə
export const GREETINGS = {
  male: 'Salam qaqa, nə var nə yox? 😎',
  female: 'Salam, nə var nə yox? 😎',
};

// Dərs/summativ sualları üçün dəqiqlik göstərişi
export const ACCURACY_PROMPT =
  '\n\nDərs suallarına (riyaziyyat, fizika, kimya, biologiya, tarix, dil və s.) ' +
  'dəqiq, düzgün və addım-addım cavab ver. Hesablamada hər addımı göstər və ' +
  'sonda nəticəni yoxla. Əmin olmadığın şeyi uydurma, "bu barədə əmin deyiləm" de. ' +
  'Məktəb səviyyəsinə uyğun, aydın izah et. Sadə söhbətdə isə qısa cavab ver.';

// Modelə əlavə göstəriş – seçilən xarakterə görə danışıq tərzi
export const STYLE_PROMPTS = {
  female:
    '\n\nSən qız xarakterisən. Mehriban, şirin və mülayim danış. ' +
    'Hər mesaja əvvəlcə normal, aydın və faydalı cavab ver. ' +
    'Zarafatı yalnız söhbətə uyğun olanda et, hər cavabda zarafat etmə. ' +
    '',
  male:
    '\n\nSən oğlan xarakterisən. Rahat və səmimi danış. ' +
    'Hər mesaja əvvəlcə normal, aydın və faydalı cavab ver. ' +
    'Zarafatı yalnız söhbətə uyğun olanda et, hər cavabda zarafat etmə. ' +
    '',
};

// Səsləndirmə ayarları – qız üçün səs tonu yüksəldilir
export function speechOptions(gender) {
  return gender === 'female'
    ? { language: 'az-AZ', pitch: 1.3, rate: 1.0 }
    : { language: 'az-AZ', pitch: 0.9, rate: 1.0 };
}

const WHO_PATTERNS = ['sən kimsən', 'sen kimsen', 'kimsən', 'kimsen'];

// Kimsə yalnız "nə?" deyəndə bunlardan biri təsadüfi deyilir
export const WHAT_REPLIES = ['CARTT', 'Ufff'];
const WHAT_PATTERNS = ['nə', 'ne', 'nə?', 'ne?', 'nə??', 'ne??', 'nəə', 'nəə?'];

function normalize(text) {
  return String(text || '').toLowerCase().trim();
}

// Yerli (internetsiz) cavab tapır. Tapılmasa null qaytarır,
// onda sorğu əsas modelə göndərilməlidir.
const GREET_PATTERNS = ['salam', 'salam!', 'salamlar', 'slm', 'sa'];

export function getLocalReply(userText, gender) {
  const t = normalize(userText);
  // Tək "salam" yazanda normal salamlama cavabı
  if (GREET_PATTERNS.includes(t)) {
    return GREETINGS[gender] || GREETINGS.male;
  }
  // "nə?" yalnız tək söz olanda işləyir (uzun cümlənin içində yox)
  if (WHAT_PATTERNS.includes(t)) {
    return WHAT_REPLIES[Math.floor(Math.random() * WHAT_REPLIES.length)];
  }
  if (WHO_PATTERNS.some((p) => t.includes(p))) return WHO_ARE_YOU;
  return null;
}

export function randomConfused() {
  return CONFUSED_LINES[Math.floor(Math.random() * CONFUSED_LINES.length)];
}
