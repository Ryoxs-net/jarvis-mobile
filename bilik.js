// Offline bilik bazası. Yeni məlumat üçün siyahıya sətir əlavə et.
const BILIK = [
  { k: ['paytaxt', 'baki'], t: 'Azərbaycanın paytaxtı Bakıdır.' },
  { k: ['musteqil', 'istiqlal'], t: 'Azərbaycan Respublikasının dövlət müstəqilliyi 18 oktyabr 1991-ci ildə bərpa edilib.' },
  { k: ['xalq cumhuriyyet', '28 may', '1918'], t: 'Azərbaycan Xalq Cümhuriyyəti 28 may 1918-ci ildə yaradılıb. Bu, müsəlman Şərqində ilk demokratik respublikadır.' },
  { k: ['valyuta', 'manat', 'pul vahid'], t: 'Azərbaycanın milli valyutası manatdır (AZN).' },
  { k: ['bayraq'], t: 'Azərbaycan bayrağı üç rənglidir: mavi, qırmızı və yaşıl. Ortada aypara və səkkizgüşəli ulduz var.' },
  { k: ['en hundur', 'bazarduzu', 'zirve'], t: 'Azərbaycanın ən hündür zirvəsi Bazardüzü dağıdır, hündürlüyü 4466 metrdir.' },
  { k: ['nizami', 'xemse'], t: 'Nizami Gəncəvi XII əsr Azərbaycan şairidir və "Xəmsə" əsərinin müəllifidir.' },
  { k: ['qiz qalasi'], t: 'Qız qalası Bakının İçərişəhər hissəsindədir və ən məşhur tarixi abidələrdən biridir.' },
  { k: ['xezer'], t: 'Xəzər dənizi dünyanın ən böyük qapalı su hövzəsidir.' },
  { k: ['elifba', 'herf'], t: 'Azərbaycan əlifbası latın qrafikalıdır və 32 hərfdən ibarətdir.' },
  { k: ['isiq suret'], t: 'İşığın boşluqda sürəti təxminən 300 000 km/san-dir.' },
  { k: ['su qaynay', 'su donur'], t: 'Normal təzyiqdə su 100 °C-də qaynayır və 0 °C-də donur.' },
  { k: ['pifaqor'], t: 'Pifaqor teoremi: düzbucaqlı üçbucaqda a² + b² = c², c hipotenuzdur.' },
];

function norm(t) {
  return String(t)
    .replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
    .replace(/ə/g, 'e').replace(/ç/g, 'c').replace(/ş/g, 's')
    .replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ü/g, 'u')
    .replace(/[.,!?;:"'’]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function findFacts(text) {
  const t = norm(text);
  if (!t) return [];
  return BILIK.filter((b) => b.k.some((w) => t.includes(w))).slice(0, 3).map((b) => b.t);
}
