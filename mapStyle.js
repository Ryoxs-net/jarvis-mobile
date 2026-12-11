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
const DARK_FILE =
  FileSystem && FileSystem.documentDirectory
    ? FileSystem.documentDirectory + 'aze_dark_style_v6.json'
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


// Binaların divarlarına pəncərə teksturası (aze_wall.png), dama isə düz örtük.
// Tekstura yalnız yaxınlaşdıranda (zoom 16+) işləyir, uzaqdan düz rəng qalır.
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
  const SPLIT = 16;

  // 1) uzaq zoom: köhnə düz rəngli bina
  const solid = { ...b, maxzoom: Math.min(b.maxzoom === undefined ? 24 : b.maxzoom, SPLIT) };

  // 2) yaxın zoom: divarlarda pəncərə teksturası
  const wallPaint = {};
  Object.keys(p).forEach((k) => {
    if (k !== 'fill-extrusion-color') wallPaint[k] = p[k];
  });
  wallPaint['fill-extrusion-pattern'] = 'aze-wall';
  const minz = Math.max(b.minzoom || 0, SPLIT);
  const walls = { ...b, id: String(b.id) + '-facade', minzoom: minz, paint: wallPaint };

  // 3) yaxın zoom: damın üstünə nazik düz örtük (damda pəncərə görünməsin)
  const capPaint = { ...p };
  capPaint['fill-extrusion-base'] = hExpr;
  capPaint['fill-extrusion-height'] = ['+', hExpr, 0.1];
  const cap = { ...b, id: String(b.id) + '-roof', minzoom: minz, paint: capPaint };

  layers.splice(idx, 1, solid, walls, cap);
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
      
