// mapStyle.js — Aze Ai / jarvis-mobile
// OpenFreeMap "liberty" stilini qaranlıq rejimə çevirir və telefonda yadda saxlayır.

let FileSystem = null;
try {
  // eslint-disable-next-line global-require
  FileSystem = require('expo-file-system/legacy');
} catch (e) {
  try {
    // eslint-disable-next-line global-require
    FileSystem = require('expo-file-system');
  } catch (e2) {
    FileSystem = null;
  }
}

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
// DİQQƏT: stil dəyişəndə bu adı artır (v7 -> v8 ...), yoxsa telefon köhnə stili oxuyur.
const DARK_FILE =
  FileSystem && FileSystem.documentDirectory
    ? FileSystem.documentDirectory + 'aze_dark_style_v7.json'
    : null;

// ---------------------------------------------------------------------------
// Qaranlıq stil: liberty stilinin bütün rənglərini tündləşdirir
// ---------------------------------------------------------------------------
function rgbToHsl(r, g, b, a) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s, l, a };
}

function parseColor(str) {
  let m = str.match(/^#([0-9a-f]{3})$/i);
  if (m) {
    const x = m[1];
    return rgbToHsl(
      parseInt(x[0] + x[0], 16),
      parseInt(x[1] + x[1], 16),
      parseInt(x[2] + x[2], 16),
      1
    );
  }
  m = str.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (m) {
    const x = m[1];
    return rgbToHsl(
      parseInt(x.slice(0, 2), 16),
      parseInt(x.slice(2, 4), 16),
      parseInt(x.slice(4, 6), 16),
      m[2] ? parseInt(m[2], 16) / 255 : 1
    );
  }
  m = str.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x));
    if (p.length < 3 || p.some((x) => Number.isNaN(x))) return null;
    return rgbToHsl(p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]);
  }
  m = str.match(/^hsla?\(([^)]+)\)$/i);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x));
    if (p.length < 3 || p.some((x) => Number.isNaN(x))) return null;
    return { h: p[0], s: p[1] / 100, l: p[2] / 100, a: p[3] === undefined ? 1 : p[3] };
  }
  return null;
}

function recolor(str, kind) {
  const c = parseColor(str);
  if (!c) return str;
  let h = c.h;
  let s2 = Math.min(c.s * 0.75, 0.7);
  let l2;
  if (kind === 'road') {
    l2 = 0.16 + c.l * 0.42; // yollar fondan açıq qalsın
  } else if (kind === 'building') {
    l2 = 0.17 + (1 - c.l) * 0.22; // binalar: ilkin boz-tünd görünüş
  } else if (kind === 'green') {
    // park, meşə, çəmən: tünd yaşıl
    h = 130;
    s2 = 0.45;
    l2 = 0.22 + (1 - c.l) * 0.30;
  } else {
    l2 = 0.07 + (1 - c.l) * 0.33; // əsas: işıqlığı çevir
  }
  return `hsla(${Math.round(h)}, ${Math.round(s2 * 100)}%, ${Math.round(l2 * 100)}%, ${Number(
    c.a.toFixed(3)
  )})`;
}

function walk(v, kind) {
  if (typeof v === 'string') return recolor(v, kind);
  if (Array.isArray(v)) return v.map((x) => walk(x, kind));
  if (v && typeof v === 'object') {
    const o = {};
    Object.keys(v).forEach((k) => {
      o[k] = walk(v[k], kind);
    });
    return o;
  }
  return v;
}

const GREEN_RE =
  /park|wood|forest|grass|garden|meadow|scrub|golf|pitch|cemetery|farmland|orchard|vineyard|wetland|nature|recreation|playground|heath/;

const ROAD_RE =
  /road|bridge|tunnel|highway|motorway|path|street|link|ramp|rail|transit|aeroway|runway|taxiway|pier|trunk|primary|secondary|tertiary|minor|service|track|ferry/;

// ---------------------------------------------------------------------------
// 3D binalar (2GIS tərzi)
//  - 9 m-dən alçaq binalar (xüsusi evlər): düz qəhvəyi, pəncərəsiz
//  - 9 m və yuxarı (yaşayış blokları): divarda yanan pəncərələr, dam düz və təmiz
//  - 30 m-dən hündür: dam mavi-boz tonda
//  - pəncərə teksturası zoom-a görə dəyişir ki, yaxınlaşanda pəncərə SAYI artmasın
// ---------------------------------------------------------------------------
const SPLIT = 17; // bu zoom-dan yuxarı pəncərə teksturası
const MID_H = 9; // metr: bundan alçaq = pəncərəsiz ev
const HIGH_H = 30; // metr: bundan hündür = mavi-boz dam
const ROOF_T = 1.0; // dam örtüyünün qalınlığı (metr)
const WALL_IMG = 'aze-wall'; // köhnə şəkil (ehtiyat)

// Bina rəngləri (istəsən buradan dəyiş)
const C_LOW = '#4d4037'; // xüsusi ev: isti qəhvəyi
const C_MID = '#383e4b'; // yaşayış bloku divarı
const C_HIGH = '#3d4868'; // hündür bina
const R_MID = '#474e5f'; // yaşayış bloku damı
const R_HIGH = '#51608a'; // hündür bina damı

const H_GET = ['to-number', ['coalesce', ['get', 'render_height'], 0]];
const COND_TALL = ['>=', H_GET, MID_H];
const COND_LOW = ['<', H_GET, MID_H];

// zoom ifadəsinin (interpolate/step) yalnız çıxış qiymətlərinə funksiya tətbiq edir
function mapOut(expr, fn) {
  if (!Array.isArray(expr)) return fn(expr);
  const head = expr[0];
  if (head === 'interpolate' || head === 'interpolate-hcl' || head === 'interpolate-lab') {
    const o = expr.slice(0, 3);
    for (let i = 3; i + 1 < expr.length; i += 2) {
      o.push(expr[i], fn(expr[i + 1]));
    }
    return o;
  }
  if (head === 'step') {
    const o = [expr[0], expr[1], fn(expr[2])];
    for (let i = 3; i + 1 < expr.length; i += 2) {
      o.push(expr[i], fn(expr[i + 1]));
    }
    return o;
  }
  return fn(expr);
}

// şərt ödənmirsə hündürlük 0 olur (yerə yapışıq düz forma, görünmür)
function onlyIf(expr, cond) {
  return mapOut(expr, (o) => ['case', cond, o, 0]);
}

function classColor(low, mid, high) {
  return ['step', H_GET, low, MID_H, mid, HIGH_H, high];
}

// zoom-a görə pəncərə şəkli: hər zoom pilləsində dünyadakı ölçü eyni qalır
function wallPattern() {
  const img = (z) => ['coalesce', ['image', 'aze-wall-' + z], ['image', WALL_IMG]];
  return ['step', ['zoom'], img(17), 18, img(18), 19, img(19)];
}

function addFacades(out) {
  const layers = out.layers || [];
  const idx = layers.findIndex(
    (l) => l.type === 'fill-extrusion' && /building/.test(String(l.id || ''))
  );
  if (idx < 0) return out;
  const b = layers[idx];
  const p = b.paint || {};
  const hExpr = p['fill-extrusion-height'];
  if (!(typeof hExpr === 'number' || Array.isArray(hExpr))) return out;
  let bExpr = p['fill-extrusion-base'];
  if (!(typeof bExpr === 'number' || Array.isArray(bExpr))) bExpr = 0;

  const id = String(b.id);
  const minz = Math.max(b.minzoom || 0, SPLIT);

  // 1) uzaq zoom: hamısı düz rəngli, hündürlüyə görə rənglənmiş, tam qeyri-şəffaf
  const far = {
    ...b,
    maxzoom: SPLIT,
    paint: {
      'fill-extrusion-base': bExpr,
      'fill-extrusion-height': hExpr,
      'fill-extrusion-color': classColor(C_LOW, C_MID, C_HIGH),
      'fill-extrusion-opacity': 1,
    },
  };
  if (b.maxzoom !== undefined && b.maxzoom <= SPLIT) {
    layers.splice(idx, 1, { ...far, maxzoom: b.maxzoom });
    out.layers = layers;
    return out;
  }

  // 2) yaxın zoom: alçaq evlər (düz qəhvəyi)
  const low = {
    ...b,
    id: id + '-low',
    minzoom: minz,
    paint: {
      'fill-extrusion-base': onlyIf(bExpr, COND_LOW),
      'fill-extrusion-height': onlyIf(hExpr, COND_LOW),
      'fill-extrusion-color': C_LOW,
      'fill-extrusion-opacity': 1,
    },
  };

  // 3) yaxın zoom: hündür binaların divarı (pəncərə teksturası)
  const walls = {
    ...b,
    id: id + '-facade',
    minzoom: minz,
    paint: {
      'fill-extrusion-base': onlyIf(bExpr, COND_TALL),
      'fill-extrusion-height': onlyIf(hExpr, COND_TALL),
      'fill-extrusion-pattern': wallPattern(),
      'fill-extrusion-opacity': 1,
    },
  };

  // 4) yaxın zoom: damın üstündə qeyri-şəffaf düz örtük (damda pəncərə görünməsin)
  const roof = {
    ...b,
    id: id + '-roof',
    minzoom: minz,
    paint: {
      'fill-extrusion-base': onlyIf(hExpr, COND_TALL),
      'fill-extrusion-height': mapOut(hExpr, (o) => ['case', COND_TALL, ['+', o, ROOF_T], 0]),
      'fill-extrusion-color': classColor(R_MID, R_MID, R_HIGH),
      'fill-extrusion-opacity': 1,
    },
  };

  layers.splice(idx, 1, far, low, walls, roof);
  out.layers = layers;
  return out;
}

function darkenStyle(style) {
  const out = JSON.parse(JSON.stringify(style));
  out.layers = (out.layers || []).map((l) => {
    if (!l.paint) return l;
    const id = String(l.id || '');
    let kind = 'base';
    if (l.type === 'fill-extrusion' || (l.type === 'fill' && /building/.test(id))) {
      kind = 'building';
    } else if (
      (l.type === 'fill' || l.type === 'line') &&
      GREEN_RE.test(id) &&
      !/label|name|road|bridge|tunnel|highway|path/.test(id)
    ) {
      kind = 'green';
    } else if ((l.type === 'line' || l.type === 'fill') && ROAD_RE.test(id) && !/label|name/.test(id)) {
      kind = 'road';
    }
    return { ...l, paint: walk(l.paint, kind) };
  });
  try {
    return addFacades(out);
  } catch (e) {
    return out;
  }
}

// Əvvəlcə yadda saxlanan qaranlıq stili oxuyur, yoxdursa internetdən götürüb yadda saxlayır.
async function loadDarkStyle() {
  if (DARK_FILE) {
    try {
      const t = await FileSystem.readAsStringAsync(DARK_FILE);
      if (t && t.length > 1000) return t;
    } catch (e) {}
  }
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 8000);
    const res = await fetch(STYLE_URL, ctrl ? { signal: ctrl.signal } : undefined);
    clearTimeout(timer);
    const json = await res.json();
    const text = JSON.stringify(darkenStyle(json));
    if (DARK_FILE) {
      try {
        await FileSystem.writeAsStringAsync(DARK_FILE, text);
      } catch (e) {}
    }
    return text;
  } catch (e) {
    return null;
  }
}

export { FileSystem, loadDarkStyle };
      
