import { Platform } from 'react-native';
import * as IntentLauncher from 'expo-intent-launcher';

// Türkçe ve Azərbaycanca sayı kökləri (ekli halleri de yakalar: yediye, yeddiyə, beşe...)
const STEMS = [
  ['sıfır', 0], ['sıfr', 0], ['yirmi', 20], ['iyirmi', 20], ['otuz', 30],
  ['kırk', 40], ['qırx', 40], ['elli', 50], ['əlli', 50],
  ['dokuz', 9], ['doqquz', 9], ['sekiz', 8], ['səkkiz', 8], ['yedi', 7], ['yeddi', 7],
  ['altı', 6], ['beş', 5], ['dört', 4], ['dörd', 4], ['üç', 3], ['iki', 2], ['bir', 1], ['on', 10],
];

function lower(t) {
  return String(t).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
}

function wordToNum(w) {
  for (const [stem, val] of STEMS) {
    if (w.startsWith(stem) && w.length - stem.length <= 3) return val;
  }
  return null;
}

// "yedi buçuk" -> "7 buçuk", "yirmi beş dakika" -> "25 dakika"
function digitify(t) {
  const out = [];
  let lastTens = false;
  for (const tok of t.split(' ')) {
    if (/^\d/.test(tok)) {
      out.push(tok);
      lastTens = false;
      continue;
    }
    const n = wordToNum(tok);
    if (n === null) {
      out.push(tok);
      lastTens = false;
      continue;
    }
    if (lastTens && n > 0 && n < 10) {
      out[out.length - 1] = String(Number(out[out.length - 1]) + n);
      lastTens = false;
    } else {
      out.push(String(n));
      lastTens = n >= 10 && n % 10 === 0;
    }
  }
  return out.join(' ');
}

async function launch(action, extra) {
  const p = IntentLauncher.startActivityAsync(action, { extra });
  // Saat uygulaması ekranı açarsa sonsuza kadar beklemeyelim
  await Promise.race([p, new Promise((r) => setTimeout(r, 1500))]);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function fmtDur(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts = [];
  if (h) parts.push(h + ' saat');
  if (m) parts.push(m + ' dəqiqə');
  if (s) parts.push(s + ' saniyə');
  return parts.join(' ');
}

function applyPeriod(d, h) {
  if (/(akşam|axşam|öğleden sonra|günortadan sonra|öğlen|günorta)/.test(d)) {
    if (h < 12) return h + 12;
  } else if (/(gece|gecə)/.test(d)) {
    if (h === 12) return 0;
    if (h >= 6 && h < 12) return h + 12;
  } else if (/(sabah|səhər)/.test(d)) {
    if (h === 12) return 0;
  }
  return h;
}

function sumUnits(str) {
  let sec = 0;
  let found = false;
  for (const mt of str.matchAll(/(\d+)\s*(saniyə|saniye|saat|dəqiqə|dakika|dəq|dk|san|sn)/g)) {
    const n = Number(mt[1]);
    const u = mt[2];
    found = true;
    if (u === 'saat') sec += n * 3600;
    else if (u === 'dakika' || u === 'dəqiqə' || u === 'dk' || u === 'dəq') sec += n * 60;
    else sec += n;
  }
  return found ? sec : 0;
}

// Komutsa cevap metnini döner, komut değilse null (o zaman normal sohbet devam eder)
export async function handleCommand(text) {
  if (Platform.OS !== 'android') return null;
  let t = lower(text)
    .replace(/[’']/g, '')
    .replace(/[,!?;"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  t = t.replace(/\bbir\s+(alarm|zamanlayıcı|sayaç|sayğac|timer|taymer)/g, '$1');
  const d = digitify(t);

  // ZAMANLAYICI
  if (/(zamanlayıcı|sayaç|sayğac|geri sayım|geri sayma|timer|taymer)/.test(d) && !d.includes('alarm')) {
    const sec = sumUnits(d);
    if (sec <= 0) return null;
    try {
      await launch('android.intent.action.SET_TIMER', {
        'android.intent.extra.alarm.LENGTH': sec,
        'android.intent.extra.alarm.MESSAGE': 'Aze AI',
        'android.intent.extra.alarm.SKIP_UI': true,
      });
      return 'Oldu, ' + fmtDur(sec) + ' üçün taymeri başlatdım.';
    } catch (e) {
      return 'Taymeri qura bilmədim: ' + (e.message || e);
    }
  }

  // ALARM
  if (/(alarm|zəngli saat|həyəcan)/.test(d) && /(kur|qur|ayarla|koy|qoy|ekle|əlavə|oluştur|yarat|çalsın|çal)/.test(d)) {
    let h = null;
    let m = 0;

    const rel = d.match(/((?:\d+\s*(?:saat|dakika|dəqiqə|dk|dəq)[^\s\d]*\s*)+)sonra/);
    if (rel) {
      const sec = sumUnits(rel[1]);
      if (sec > 0) {
        const when = new Date(Date.now() + sec * 1000);
        h = when.getHours();
        m = when.getMinutes();
      }
    }
    if (h === null) {
      let mt = d.match(/(\d{1,2})\s*[:.]\s*(\d{2})/);
      if (mt) {
        h = Number(mt[1]);
        m = Number(mt[2]);
      } else if ((mt = d.match(/(\d{1,2})[^\s\d]*\s+(?:buçuk|yarım)/))) {
        h = Number(mt[1]);
        m = 30;
      } else if ((mt = d.match(/(\d{1,2})[^\s\d]*\s+(\d{2})\b/))) {
        h = Number(mt[1]);
        m = Number(mt[2]);
      } else if ((mt = d.match(/(\d{1,2})/))) {
        h = Number(mt[1]);
      }
      if (h !== null) h = applyPeriod(d, h);
    }
    if (h === null || h > 23 || m > 59) {
      return 'Siqnalı neçəyə quraq? Məsələn: "səhər 7.30-a alarm qur" de.';
    }
    try {
      await launch('android.intent.action.SET_ALARM', {
        'android.intent.extra.alarm.HOUR': h,
        'android.intent.extra.alarm.MINUTES': m,
        'android.intent.extra.alarm.MESSAGE': 'Aze AI',
        'android.intent.extra.alarm.SKIP_UI': true,
      });
      return 'Oldu, alarmı ' + pad(h) + ':' + pad(m) + ' üçün qurdum.';
    } catch (e) {
      return 'Alarmı qura bilmədim: ' + (e.message || e);
    }
  }

  return null;
}
