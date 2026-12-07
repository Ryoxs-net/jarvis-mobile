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
  { k: ['isiq suret', 'isigin suret'], t: 'İşığın boşluqda sürəti təxminən 300 000 km/san-dir.' },
  { k: ['qaynay', 'donur', 'donma'], t: 'Normal təzyiqdə su 100 °C-də qaynayır və 0 °C-də donur.' },
  { k: ['pifaqor'], t: 'Pifaqor teoremi: düzbucaqlı üçbucaqda a² + b² = c², c hipotenuzdur.' },
  { k: ['kvadrat tenlik', 'diskriminant'], t: 'Kvadrat tənlik ax² + bx + c = 0. Diskriminant D = b² − 4ac. D > 0 olanda iki kök, D = 0 olanda bir kök, D < 0 olanda həqiqi kök yoxdur. Köklər x = (−b ± √D) / (2a).' },
  { k: ['sahe'], t: 'Sahələr: kvadrat a²; düzbucaqlı a·b; üçbucaq (a·h)/2; paraleloqram a·h; trapesiya ((a+b)/2)·h; dairə π·r².' },
  { k: ['cevre', 'daire'], t: 'Çevrənin uzunluğu C = 2·π·r, dairənin sahəsi S = π·r², π ≈ 3,14.' },
  { k: ['ucbucaq', 'ucbucag', 'bucaqlarin cemi'], t: 'Üçbucağın daxili bucaqlarının cəmi 180°, dördbucaqlınınkı 360°-dir.' },
  { k: ['qisaldilmis vurma'], t: '(a+b)² = a² + 2ab + b²; (a−b)² = a² − 2ab + b²; a² − b² = (a−b)(a+b).' },
  { k: ['faiz'], t: 'a ədədinin p faizi = a · p / 100.' },
  { k: ['nyuton', 'agirliq'], t: 'Nyutonun II qanunu: F = m·a. Ağırlıq qüvvəsi F = m·g, g ≈ 9,8 m/s² (məsələlərdə çox vaxt 10).' },
  { k: ['suret'], t: 'Bərabərsürətli hərəkətdə sürət v = S / t, yol S = v·t, zaman t = S / v.' },
  { k: ['tezyiq', 'teziq'], t: 'Təzyiq p = F / S (vahidi Paskal, Pa).' },
  { k: ['om qanun', 'cereyan sidd', 'muqavimet'], t: 'Om qanunu: I = U / R. Elektrik gücü P = U·I. İş A = F·S, güc N = A / t.' },
  { k: ['sixliq'], t: 'Sıxlıq ρ = m / V.' },
  { k: ['kinetik', 'potensial'], t: 'Kinetik enerji E = m·v²/2, potensial enerji E = m·g·h.' },
  { k: ['sesin suret'], t: 'Səsin havada sürəti təxminən 340 m/s-dir.' },
  { k: ['kelvin'], t: 'T(K) = t(°C) + 273.' },
  { k: ['planet', 'gunes sistem'], t: 'Günəş sistemində 8 planet var: Merkuri, Venera, Yer, Mars, Yupiter, Saturn, Uran, Neptun.' },
  { k: ['sait'], t: 'Azərbaycan dilində 9 sait var: a, e, ə, ı, i, o, ö, u, ü. Samit sayı 23-dür.' },
  { k: ['ismin hal', 'adliq', 'yiyelik', 'yonluk', 'tesirlik', 'yerlik', 'cixisliq'], t: 'İsmin 6 halı var: adlıq (kim? nə?), yiyəlik (kimin? nəyin?), yönlük (kimə? nəyə?), təsirlik (kimi? nəyi?), yerlik (kimdə? nədə?), çıxışlıq (kimdən? nədən?).' },
  { k: ['nitq hisse'], t: 'Müstəqil nitq hissələri: isim, sifət, say, əvəzlik, feil, zərf. Köməkçi nitq hissələri: qoşma, bağlayıcı, ədat. Nida ayrıca qeyd olunur.' },
  { k: ['cumle uzv', 'mubteda', 'xeber'], t: 'Cümlə üzvləri: mübtəda (kim? nə?), xəbər (nə edir? necədir?), tamamlıq, təyin (hansı? neçənci?), zərflik (necə? harada? nə vaxt?).' },
  { k: ['xetai', 'sefevi'], t: 'Şah İsmayıl Xətai 1501-ci ildə Təbrizdə Səfəvilər dövlətini yaratdı.' },
  { k: ['babek'], t: 'Babək Xürrəmilər hərəkatının rəhbəridir. Hərəkat Ərəb xilafətinə qarşı idi, Babək 837-ci ildə edam edildi.' },
  { k: ['gulustan', 'turkmencay'], t: 'Gülüstan müqaviləsi 1813-cü ildə, Türkmənçay müqaviləsi 1828-ci ildə bağlanıb. Azərbaycan Rusiya və İran arasında bölünüb.' },
  { k: ['20 yanvar'], t: '20 Yanvar 1990-cı ildə Sovet ordusu Bakıya daxil olub, çoxlu mülki insan həlak olub. Bu faciə "Qanlı Yanvar" adlanır.' },
  { k: ['fuzuli'], t: 'Məhəmməd Füzuli XVI əsr Azərbaycan şairidir, "Leyli və Məcnun" poemasının müəllifidir.' },
  { k: ['qorqud'], t: '"Kitabi-Dədə Qorqud" oğuz türklərinin qədim qəhrəmanlıq eposudur.' },
  { k: ['paytaxt'], t: 'Paytaxtlar: Fransa Paris, Türkiyə Ankara, Almaniya Berlin, Rusiya Moskva, ABŞ Vaşinqton, Yaponiya Tokio, Gürcüstan Tbilisi, İran Tehran, Böyük Britaniya London, İtaliya Roma.' },
  { k: ['everest'], t: 'Dünyanın ən hündür zirvəsi Everestdir, hündürlüyü təxminən 8849 metrdir.' },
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
