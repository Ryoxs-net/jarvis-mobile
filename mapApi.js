// mapApi.js — Aze Ai / jarvis-mobile
// Yer axtarışı (Photon / OpenStreetMap) və marşrut (OSRM, openstreetmap.de).
// Hər ikisi pulsuzdur, amma internet tələb edir.

const BBOX = '44.7,38.3,51.0,42.0'; // Azərbaycan: minLon,minLat,maxLon,maxLat

async function getJson(url, ms) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = setTimeout(() => ctrl && ctrl.abort(), ms || 9000);
  try {
    const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function searchPlaces(text) {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(text)}&limit=8&bbox=${BBOX}`;
  const json = await getJson(url, 9000);
  const seen = {};
  const out = [];
  (json.features || []).forEach((f) => {
    const p = f.properties || {};
    const c = f.geometry && f.geometry.coordinates;
    if (!c) return;
    const street = [p.street, p.housenumber].filter(Boolean).join(' ');
    const title = p.name || street || p.city || p.county || '';
    if (!title) return;
    const parts = [p.name ? street : '', p.district, p.city, p.county, p.state].filter(Boolean);
    const sub = parts.filter((x, i) => parts.indexOf(x) === i && x !== title).join(', ');
    const key = `${title}|${sub}|${c[0].toFixed(3)}|${c[1].toFixed(3)}`;
    if (seen[key]) return;
    seen[key] = 1;
    out.push({ id: key, title, sub, coord: [c[0], c[1]] });
  });
  return out;
}

const HOST = { foot: 'routed-foot', bike: 'routed-bike', car: 'routed-car' };

export async function getRoute(mode, from, to) {
  const url =
    `https://routing.openstreetmap.de/${HOST[mode]}/route/v1/driving/` +
    `${from[0]},${from[1]};${to[0]},${to[1]}?overview=full&geometries=geojson&steps=false`;
  const json = await getJson(url, 12000);
  const r = json.routes && json.routes[0];
  if (!r || !r.geometry) throw new Error('no route');
  return { distance: r.distance, duration: r.duration, coords: r.geometry.coordinates };
}

export function fmtDur(sec) {
  const m = Math.max(1, Math.round(sec / 60));
  if (m < 60) return `${m} dəq`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm ? `${h} saat ${mm} dəq` : `${h} saat`;
}

export function fmtDist(m) {
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}
