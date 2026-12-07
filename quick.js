// Dərhal (modelsiz) cavablar: salam, saat, tarix, sadə hesablama. Yavaş modeli gözlətmir.
const DAYS = ['bazar', 'bazar ertəsi', 'çərşənbə axşamı', 'çərşənbə', 'cümə axşamı', 'cümə', 'şənbə'];
const MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr',
];

const HELLOS = [
  'Salam! Necəsən? Sənə necə kömək edə bilərəm?',
  'Salam! Aze AI xidmətindədir. Nə lazımdır?',
];

function norm(t) {
  return String(t)
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/[.,!?;:"'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const pad = (n) => String(n).padStart(2, '0');

export function quickReply(text) {
  const t = norm(text);
  if (!t) return null;

  if (/^(salam|səlam|salam əleyküm|selam|merhaba|hello|hi|hey)$/.test(t)) {
    return HELLOS[Math.floor(Math.random() * HELLOS.length)];
  }
  if (/^(necəsən|necəsiniz|nə var nə yox|necə gedir)$/.test(t)) {
    return 'Yaxşıyam, sağ ol! Sən necəsən?';
  }
  if (/saat (neçədir|neçə|nə qədər)/.test(t) || /^saat$/.test(t)) {
    const d = new Date();
    return 'Saat indi ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '-dir.';
  }
  if (/(bu gün|bugün).*(neçəsi|tarix|hansı gün)|^tarix$|günlərdən nə/.test(t)) {
    const d = new Date();
    return 'Bu gün ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ', ' + DAYS[d.getDay()] + '.';
  }

  const raw = String(text).toLowerCase().replace(/\s+/g, '');
  const m = raw.match(/^(?:hesabla:?)?(\d+(?:[.,]\d+)?)([+\-*/x×÷:])(\d+(?:[.,]\d+)?)(?:=|neçədir|neçə|nəqədər)?\??$/);
  if (m) {
    const a = parseFloat(m[1].replace(',', '.'));
    const b = parseFloat(m[3].replace(',', '.'));
    const op = m[2];
    let r;
    if (op === '+') r = a + b;
    else if (op === '-') r = a - b;
    else if (op === '*' || op === 'x' || op === '×') r = a * b;
    else {
      if (b === 0) return 'Sıfıra bölmək olmaz 😄';
      r = a / b;
    }
    return m[1] + ' ' + op + ' ' + m[3] + ' = ' + Math.round(r * 1e6) / 1e6;
  }
  return null;
}
  
