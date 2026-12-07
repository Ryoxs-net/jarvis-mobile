// Dərhal (modelsiz) cavablar: salam, saat, tarix, hesablama. Yavaş modeli gözlətmir.
const DAYS = ['bazar', 'bazar ertəsi', 'çərşənbə axşamı', 'çərşənbə', 'cümə axşamı', 'cümə', 'şənbə'];
const MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr',
];

const HELLOS = [
  'Salam! Necəsən? Sənə necə kömək edə bilərəm?',
  'Salam! Aze AI xidmətindədir. Nə lazımdır?',
];

// Hərfləri sadələşdirir: ə=e, ç=c, ş=s, ğ=g, ı=i, ö=o, ü=u
function norm(t) {
  return String(t)
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/ə/g, 'e')
    .replace(/ç/g, 'c')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/[.,!?;:"'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const pad = (n) => String(n).padStart(2, '0');

// Təhlükəsiz hesab maşını (eval istifadə etmir)
function calc(s) {
  let i = 0;
  const peek = () => s[i];

  function expr() {
    let v = term();
    while (peek() === '+' || peek() === '-') {
      const o = s[i++];
      const r = term();
      v = o === '+' ? v + r : v - r;
    }
    return v;
  }
  function term() {
    let v = power();
    while (peek() === '*' || peek() === '/') {
      const o = s[i++];
      const r = power();
      if (o === '/') {
        if (r === 0) throw new Error('div0');
        v /= r;
      } else v *= r;
    }
    return v;
  }
  function power() {
    if (peek() === '-') { i++; return -power(); }
    if (peek() === '+') { i++; return power(); }
    let b = prefix();
    while (peek() === '^') {
      i++;
      let neg = false;
      if (peek() === '-') { i++; neg = true; }
      const e = prefix();
      b = Math.pow(b, neg ? -e : e);
    }
    return b;
  }
  function prefix() {
    if (peek() === '√') {
      i++;
      const x = prefix();
      if (x < 0) throw new Error('neg');
      return Math.sqrt(x);
    }
    return atom();
  }
  function atom() {
    if (peek() === '(') {
      i++;
      const v = expr();
      if (peek() !== ')') throw new Error('paren');
      i++;
      return v;
    }
    const m = s.slice(i).match(/^\d+(\.\d+)?|^\.\d+/);
    if (!m) throw new Error('num');
    i += m[0].length;
    return parseFloat(m[0]);
  }

  try {
    const v = expr();
    if (i !== s.length || !isFinite(v)) return null;
    return v;
  } catch (e) {
    return e.message === 'div0' ? 'div0' : null;
  }
}

function tryMath(text) {
  let s = String(text).toLowerCase();
  s = s.replace(/hesabla|cavab|nədir|nedir|neçədir|necedir|neçə|nece|nəqədər|neqeder|[=?]/g, ' ');
  s = s.replace(/\s+/g, '').replace(/^:+|:+$/g, '');
  s = s.replace(/([\d)²³])x([\d(√])/g, '$1*$2');
  if (!/^[0-9.,+\-*/^()√²³×÷:·]+$/.test(s)) return null;
  if (!/\d/.test(s)) return null;
  if (!/[+\-*/^√²³×÷:·]/.test(s)) return null;

  const expr = s
    .replace(/[×·]/g, '*')
    .replace(/[÷:]/g, '/')
    .replace(/,/g, '.')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3');

  const r = calc(expr);
  if (r === null) return null;
  if (r === 'div0') return 'Sıfıra bölmək olmaz 😄';
  return s + ' = ' + Math.round(r * 1e6) / 1e6;
}

export function quickReply(text) {
  const t = norm(text);
  if (!t) return null;
  const d = new Date();

  if (/^(salam|selam|salam eleykum|merhaba|hello|hi|hey)$/.test(t)) {
    return HELLOS[Math.floor(Math.random() * HELLOS.length)];
  }
  if (/^(necesen|necesiniz|ne var ne yox|nece gedir)$/.test(t)) {
    return 'Yaxşıyam, sağ ol! Sən necəsən?';
  }
  if (/saat (necedir|nece|ne qeder)|^saat$/.test(t)) {
    return 'Saat indi ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '-dir.';
  }
  if (/hansi ay|ayin hansi|aydayiq/.test(t)) {
    return 'İndi ' + MONTHS[d.getMonth()] + ' ayıdır.';
  }
  if (/hansi il|ildeyik|il necedir/.test(t)) {
    return 'İndi ' + d.getFullYear() + '-ci ildir.';
  }
  if (/necesi|ayin necesi|^tarix$|gunlerden ne|hansi gun|bu gun ayin|bu gun hansi/.test(t)) {
    return 'Bu gün ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ', ' + DAYS[d.getDay()] + '.';
  }

  return tryMath(text);
  }
