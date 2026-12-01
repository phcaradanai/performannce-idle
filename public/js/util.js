// Small math + color helpers shared by every module.
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp((v - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const TAU = Math.PI * 2;

// Deterministic PRNG so the painted sprites are identical every session.
export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Cheap 1-D value noise (smooth, deterministic) for sway / wobble.
export function noise1(x, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n) => {
    const s = Math.sin((n + seed * 57.13) * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
  const u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u) * 2 - 1;
}

// ---------- color ----------
const cache = new Map();
export function hexToRgb(hex) {
  let c = cache.get(hex);
  if (c) return c;
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  cache.set(hex, c);
  return c;
}
export const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
export function mix(c1, c2, t, a = 1) {
  const A = hexToRgb(c1), B = hexToRgb(c2);
  return rgb(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t), a);
}
export function mixHex(c1, c2, t) {
  const A = hexToRgb(c1), B = hexToRgb(c2);
  const h = (v) => Math.round(v).toString(16).padStart(2, '0');
  return '#' + h(lerp(A[0], B[0], t)) + h(lerp(A[1], B[1], t)) + h(lerp(A[2], B[2], t));
}
// Darken toward a cool plum rather than black, keeps outlines painterly.
export const shade = (hex, t) => mixHex(hex, '#3b2e45', t);
export const tint = (hex, t) => mixHex(hex, '#fff8ea', t);
export const alpha = (hex, a) => {
  const c = hexToRgb(hex);
  return rgb(c[0], c[1], c[2], a);
};

// ---------- palette & themes ----------
// One limited, muted palette drives every painter, the sky and the HUD. Themes
// override a small set of keys (grass, trees, roofs, hills, sky); everything else
// is shared so the world keeps one visual language.
const BASE = {
  ink: '#46374f', cream: '#fbf4e8', parchment: '#f3e9da',
  grass: '#a8b892', grass2: '#95a884', grass3: '#7e937a', grassLight: '#c9d2ad',
  groundFar: '#bfc9a2', groundNear: '#8ea181', topFar: '#8d9c88', topMid: '#9cae8a',
  moss: '#8ea68b', forest: '#738f80', pine: '#6f9191', pineDark: '#5a7778',
  treeOak: '#8ea68b', treePine: '#6f9191', treeBlossom: '#ecc4c3', treeBirch: '#a9bb8f', treeAutumn: '#e5b58c',
  blossom: '#ecc4c3', blossomDark: '#d0a1a8', autumn: '#e5b58c',
  road: '#e7d8bc', road2: '#cfba99', dirt: '#c4a78b',
  wheat: '#dcc07e', wheat2: '#d0b071', wheatHead: '#eed79b',
  stone: '#dbd2c8', stone2: '#b7adb3', stoneDark: '#887f90',
  wood: '#ae8668', wood2: '#8e6c5a', woodDark: '#665054',
  plaster: '#f5e9d6', plaster2: '#e7d7bf', wall1: '#f2e2d2', wall2: '#f1e0d6', wall3: '#efe3cc', wall4: '#f0e6d8',
  roofRed: '#d38e7e', roofBlue: '#85a6a8', roofMoss: '#9aae89', roofPlum: '#a993b1', roofSand: '#dfb487',
  coral: '#e19d88', sky: '#a1c0cc', mustard: '#e2c482', lavender: '#ae9ec5', sage: '#9fbca5', rose: '#dea7b0',
  teal: '#7fb3b0', peach: '#f0bf9f',
  skin: '#f0c8a8', skin2: '#d9a582', skin3: '#b98066',
  water: '#9fc5ca', waterDeep: '#80a9b2',
  core: '#86d8cc', coreHot: '#dcfff7',
  ember: '#eba985', emberHot: '#fbdcb4',
  gloom: '#78628c', gloom2: '#58486a', mist: '#c0c6da',
  gold: '#ecc873', goldDark: '#c89c50',
  glass: '#646582', glassLit: '#f6d6a6',
  hill1: '#bfc3d8', hill2: '#abbdb8', hill3: '#9fb296', treeline: '#869f88', haze: '#f3e7d2',
};
// sky stops: [dayFraction, zenith, horizon]; night grade: multiply colour + strength
export const THEMES = {
  meadow: {
    name: 'Sage Meadow', sw: ['#a8b892', '#d38e7e', '#85a6a8', '#f3e7d2'],
    pal: {},
    sky: [[0, '#8b88bb', '#c2b4d3'], [0.2, '#948bb7', '#e6b6bb'], [0.27, '#a6b4cd', '#f6d0b5'], [0.4, '#a9cad6', '#f3e7d2'],
      [0.62, '#a9cad6', '#f3e7d2'], [0.76, '#a097bf', '#f2bda6'], [0.84, '#8b82b2', '#d9adbb'], [1, '#8b88bb', '#c2b4d3']],
    night: [136, 128, 184, 0.8],
  },
  blossom: {
    name: 'Peach Blossom', sw: ['#e2b4b6', '#f0c6a6', '#b39cbf', '#f8e6da'],
    pal: {
      grass: '#b0b78f', grass2: '#9fa983', grass3: '#879479', grassLight: '#d2d3ad', groundFar: '#cbcca5', groundNear: '#99a283', topFar: '#9a9a8a', topMid: '#a8ad8c',
      treeOak: '#e2b4b6', treeAutumn: '#f0c6a6', treeBirch: '#c3cc9c', treePine: '#7f9d94', treeBlossom: '#f2d3d2',
      moss: '#a3ae8a', pine: '#7f9d94', pineDark: '#66817c',
      roofRed: '#d99a95', roofBlue: '#b39cbf', roofMoss: '#e3b89b', roofPlum: '#c79fb2', roofSand: '#e9c29a',
      hill1: '#d4c4d6', hill2: '#cbbcc4', hill3: '#b5b698', treeline: '#a3a88c', haze: '#f8e6dc',
    },
    sky: [[0, '#968bb8', '#cdb6cf'], [0.2, '#9e8db6', '#ecbabd'], [0.27, '#c3b6d0', '#f9cfba'], [0.4, '#bfd2da', '#f8e6da'],
      [0.62, '#bfd2da', '#f8e6da'], [0.76, '#b8a2c4', '#f6c1ac'], [0.84, '#9a88b2', '#e1b1bc'], [1, '#968bb8', '#cdb6cf']],
    night: [146, 130, 178, 0.78],
  },
  lavender: {
    name: 'Lavender Dusk', sw: ['#a3b39d', '#9d90bf', '#7fa3ad', '#ece4ee'],
    pal: {
      grass: '#a3b39d', grass2: '#91a28e', grass3: '#7b8c80', grassLight: '#c5cfb6', groundFar: '#bcc6ae', groundNear: '#8a9a89', topFar: '#8c9690', topMid: '#9aa894',
      treeOak: '#93ac9d', treeAutumn: '#b9a8cd', treeBlossom: '#dcc0d9', treeBirch: '#a8b89a', treePine: '#73969a',
      moss: '#93ac9d', pine: '#73969a', pineDark: '#5c7c82',
      roofRed: '#b88ca8', roofBlue: '#7fa3ad', roofMoss: '#9aaf9c', roofPlum: '#9d90bf', roofSand: '#d9b4a0',
      hill1: '#c3bfdc', hill2: '#b2b8cd', hill3: '#a1b0a1', treeline: '#8b9e93', haze: '#ece4ee',
    },
    sky: [[0, '#8884bd', '#bdb2d6'], [0.2, '#8f86b9', '#dfb4c1'], [0.27, '#aaa7cd', '#f2cec5'], [0.4, '#b4bfdc', '#efe6ea'],
      [0.62, '#b4bfdc', '#efe6ea'], [0.76, '#9f93c5', '#eabab9'], [0.84, '#8681b5', '#d2acc1'], [1, '#8884bd', '#bdb2d6']],
    night: [132, 122, 186, 0.82],
  },
};
export const PAL = {};
export let theme = THEMES.meadow, themeId = 'meadow', themeGen = 0;
export let seasonId = 1;   // 0 spring, 1 summer, 2 autumn, 3 winter
// seasons are layered over the chosen palette: fresher greens and blossom in spring,
// warm canopies in autumn, frost and snow in winter
function seasonal(P, sn) {
  const m = (k, c, t) => { P[k] = mixHex(P[k], c, t); };
  P.snow = null;
  if (sn === 0) {
    m('treeOak', P.grassLight, 0.22); m('treeBirch', P.grassLight, 0.25); m('grass', P.grassLight, 0.12); m('groundFar', P.grassLight, 0.15);
  } else if (sn === 2) {
    m('treeOak', P.autumn, 0.7); m('treeBirch', P.mustard, 0.5); m('treeBlossom', P.coral, 0.35); m('moss', P.autumn, 0.3);
    for (const k of ['grass', 'grass2', 'groundFar', 'groundNear', 'topMid']) m(k, P.wheat, 0.22);
  } else if (sn === 3) {
    for (const k of ['grass', 'grass2', 'grass3', 'grassLight', 'groundFar', 'groundNear', 'topFar', 'topMid']) m(k, '#f4f1ee', k === 'grass3' ? 0.35 : 0.55);
    for (const k of ['treeOak', 'treeBirch', 'treeAutumn', 'treeBlossom', 'moss', 'sage']) { m(k, P.stone2, 0.4); m(k, '#f6f3f0', 0.25); }
    m('treePine', '#f6f3f0', 0.15); m('pine', '#f6f3f0', 0.15);
    for (const k of ['hill1', 'hill2', 'hill3', 'treeline']) m(k, '#f4f1ee', 0.35);
    m('water', '#eef3f4', 0.55); m('waterDeep', '#e2eaee', 0.5); m('wheat', P.stone, 0.5); m('wheat2', P.stone, 0.5);
    P.snow = '#fbf9f6';
  }
}
export function applyTheme(id, sn = seasonId) {
  themeId = THEMES[id] ? id : 'meadow';
  theme = THEMES[themeId];
  seasonId = sn;
  Object.assign(PAL, BASE, theme.pal);
  seasonal(PAL, sn);
  themeGen++;
  // the HUD and panels share the world's colours
  if (typeof document !== 'undefined') {
    const st = document.documentElement.style;
    for (const k of ['ink', 'cream', 'parchment', 'core', 'gold', 'coral', 'sage', 'lavender', 'rose', 'teal', 'peach', 'wood', 'stone2', 'haze', 'sky', 'mustard']) st.setProperty('--p-' + k, PAL[k]);
  }
}
applyTheme('meadow');
// colour that may be a palette key (villager clothes, roofs) or a literal
export const pc = (c) => PAL[c] || c;
