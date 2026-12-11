// offlineData.js — offline xəritə rayonları

export const PACK_PREFIX = 'aze_';

// bounds: sw = [lng, lat] (cənub-qərb), ne = [lng, lat] (şimal-şərq)
export const REGIONS = [
  { id: 'baki', name: 'Bakı + Abşeron', sw: [49.55, 40.2], ne: [50.45, 40.62], minZoom: 6, maxZoom: 14, mb: 70 },
  { id: 'sumqayit', name: 'Sumqayıt', sw: [49.5, 40.5], ne: [49.85, 40.7], minZoom: 6, maxZoom: 14, mb: 25 },
  { id: 'gence', name: 'Gəncə', sw: [46.2, 40.55], ne: [46.5, 40.78], minZoom: 6, maxZoom: 14, mb: 25 },
  { id: 'qarabag', name: 'Qarabağ', sw: [46.0, 39.0], ne: [47.4, 40.2], minZoom: 6, maxZoom: 13, mb: 35 },
  { id: 'seki', name: 'Şəki', sw: [46.9, 41.0], ne: [47.5, 41.5], minZoom: 6, maxZoom: 13, mb: 20 },
  { id: 'mingecevir', name: 'Mingəçevir', sw: [46.8, 40.6], ne: [47.4, 41.0], minZoom: 6, maxZoom: 13, mb: 15 },
  { id: 'lenkeran', name: 'Lənkəran', sw: [48.5, 38.55], ne: [49.1, 39.0], minZoom: 6, maxZoom: 13, mb: 20 },
  { id: 'naxcivan', name: 'Naxçıvan', sw: [44.75, 38.85], ne: [46.2, 39.85], minZoom: 6, maxZoom: 13, mb: 35 },
  { id: 'olke', name: 'Azərbaycan (az detallı)', sw: [44.7, 38.3], ne: [51.0, 42.0], minZoom: 0, maxZoom: 9, mb: 10 },
];

export const fmtBytes = (b) => {
  if (!b || b <= 0) return '0 MB';
  const mb = b / (1024 * 1024);
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
};
