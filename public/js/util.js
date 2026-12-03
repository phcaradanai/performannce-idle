// Small math + color helpers shared by every module.
import { IW } from './artdir.js';
import { inkPalette, inkSky } from './inkwell.js';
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
// Art Bible, "one light": art drawn from fixed hex values (visitors, mobs, companions, eggs) borrows the active palette's
// key light and shadow hue, keeping its own value structure, so it never looks pasted onto the world.
const harmCache = new Map();
let harmGen = -1;
export function H(c, t = 0.11) {
  if (harmGen !== themeGen) { harmCache.clear(); harmGen = themeGen; }
  const k = c + t;
  let v = harmCache.get(k);
  if (v === undefined) {
    const [r, g, b] = hexToRgb(c), lum = clamp((0.3 * r + 0.55 * g + 0.15 * b) / 255 * 1.1, 0, 1);
    v = mixHex(c, mixHex(theme.shadeCol, theme.key, lum), t * (theme.chroma || 1));
    harmCache.set(k, v);
  }
  return v;
}
// ---------- OKLab: colour relationships are judged where the eye does ----------
const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const unlin = (c) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export function toLab(hex) {
  const [R, G, B] = hexToRgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function fromLab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const ch = (v) => Math.round(clamp(unlin(clamp(v, 0, 1)), 0, 255));
  const R = ch(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), G = ch(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), B = ch(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return '#' + [R, G, B].map((v) => v.toString(16).padStart(2, '0')).join('');
}
// Re-tune a colour: chroma multiplier, lightness shift, and a pull toward another colour's hue
// (the pull acts on a/b only, so it recolours light without changing how bright it is).
export function retune(hex, { c = 1, l = 0, to = null, t = 0 } = {}) {
  const [L, a, b] = toLab(hex);
  let A = a * c, B = b * c;
  if (to && t) { const [, ta, tb] = toLab(to); const tc = Math.hypot(ta, tb) || 1, hc = Math.hypot(A, B); const k = Math.max(hc, tc * 0.35) / tc; A += (ta * k - A) * t; B += (tb * k - B) * t; }
  return fromLab([clamp(L + l, 0.04, 0.99), A, B]);
}
// Shadows fall toward the palette's own shadow hue and stay rich (chroma is kept, not greyed away);
// tints rise toward its key light. Both follow the active palette so every painter shares one atmosphere.
let SHADE_HEX = '#3b2e45', LIGHT_HEX = '#fff8ea';
const shadeCache = new Map(), litCache = new Map();
export function shade(hex, t) {
  const k = hex + t;
  let v = shadeCache.get(k);
  if (v) return v;
  const [L, a, b] = toLab(hex), [Ls, as, bs] = toLab(SHADE_HEX);
  const rich = 1 + 0.2 * t;
  v = fromLab([L + (Ls - L) * t, (a + (as - a) * t * 0.8) * rich, (b + (bs - b) * t * 0.8) * rich]);
  if (shadeCache.size > 4000) shadeCache.clear();
  shadeCache.set(k, v);
  return v;
}
export const tint = (hex, t) => mixHex(hex, LIGHT_HEX, t);
export const shadeHex = () => SHADE_HEX;
export const keyHex = () => LIGHT_HEX;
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
    key: '#ffe2ae', shadeCol: '#46385f', chroma: 1.16,
    name: 'Sage Meadow', sw: ['#a8b892', '#d38e7e', '#85a6a8', '#f3e7d2'],
    pal: {},
    sky: [[0, '#8b88bb', '#c2b4d3'], [0.2, '#948bb7', '#e6b6bb'], [0.27, '#a6b4cd', '#f6d0b5'], [0.4, '#a9cad6', '#f3e7d2'],
      [0.62, '#a9cad6', '#f3e7d2'], [0.76, '#a097bf', '#f2bda6'], [0.84, '#8b82b2', '#d9adbb'], [1, '#8b88bb', '#c2b4d3']],
    night: [136, 128, 184, 0.8],
  },
  blossom: {
    key: '#ffd8c6', shadeCol: '#583a58', chroma: 1.12,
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
    key: '#f6dcf0', shadeCol: '#3c3a72', chroma: 1.22,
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
  // families earned over time (see works.js THEME_REQ): each keeps the same soft contrast
  honey: {
    key: '#ffd9a2', shadeCol: '#5a3a46', chroma: 1.14,
    name: 'Honey Hearth', sw: ['#e6b679', '#d9906a', '#b5b88a', '#f8e7cc'],
    pal: {
      grass: '#b5b88a', grass2: '#a3a87c', grass3: '#8c936f', grassLight: '#d6d3a6', groundFar: '#cdc89c', groundNear: '#9c9f78', topFar: '#9c9a80', topMid: '#adae86',
      treeOak: '#a8b277', treeAutumn: '#e2a96c', treeBirch: '#c6c688', treePine: '#6f9484', treeBlossom: '#efc8a8', moss: '#a7a879', pine: '#7f9682', pineDark: '#677c6c',
      roofRed: '#d9906a', roofBlue: '#8fa6a0', roofMoss: '#b3a874', roofPlum: '#b88f8a', roofSand: '#e6b679',
      hill1: '#dcc6b4', hill2: '#cfbfa3', hill3: '#b8b48c', treeline: '#a19f7c', haze: '#f8e7cc',
    },
    sky: [[0, '#8d84b0', '#cdb2c4'], [0.2, '#a08ab0', '#f0bca8'], [0.27, '#c8b4c0', '#fbd3a8'], [0.4, '#a2c6d6', '#f9e6c8'],
      [0.62, '#a2c6d6', '#f9e6c8'], [0.76, '#c09ab0', '#f8bf96'], [0.84, '#9583ae', '#e6aea8'], [1, '#8d84b0', '#cdb2c4']],
    night: [150, 128, 170, 0.78],
  },
  seaglass: {
    key: '#e4f6ec', shadeCol: '#2e4a6c', chroma: 1.16,
    name: 'Seaglass', sw: ['#7aaab4', '#a2bba6', '#d6978a', '#edf2ec'],
    pal: {
      grass: '#a2bba6', grass2: '#90ab98', grass3: '#7a958a', grassLight: '#c6d7c2', groundFar: '#b9cbb2', groundNear: '#89a291', topFar: '#88a097', topMid: '#98b09e',
      treeOak: '#8fb0a2', treeAutumn: '#d8b89a', treeBirch: '#a9c2a6', treePine: '#6c9497', treeBlossom: '#e3c6cc', moss: '#8fb0a2', pine: '#6c9497', pineDark: '#567a80',
      roofRed: '#d6978a', roofBlue: '#7aaab4', roofMoss: '#93b3a0', roofPlum: '#9fa0c0', roofSand: '#e3c4a0',
      hill1: '#b9cfdc', hill2: '#a6c6c8', hill3: '#9ab8a6', treeline: '#80a196', haze: '#edf2ec',
    },
    sky: [[0, '#7f8bb8', '#b3bdd6'], [0.2, '#8b90b8', '#dcbcc4'], [0.27, '#a3bcd0', '#f1d6c4'], [0.4, '#9fcfda', '#eef2ea'],
      [0.62, '#9fcfda', '#eef2ea'], [0.76, '#98a6c6', '#eec4b4'], [0.84, '#8086b2', '#c9b2c6'], [1, '#7f8bb8', '#b3bdd6']],
    night: [124, 136, 184, 0.8],
  },
  plum: {
    key: '#ffd3da', shadeCol: '#46285c', chroma: 1.16,
    name: 'Plum Twilight', sw: ['#9a7fa6', '#c2848f', '#aab097', '#f2e4ea'],
    pal: {
      grass: '#a6b48f', grass2: '#94a483', grass3: '#7d8e78', grassLight: '#c8d0b0', groundFar: '#bec5a6', groundNear: '#8a9a80', topFar: '#94948a', topMid: '#a2a790',
      treeOak: '#a3a48e', treeAutumn: '#cf9fa8', treeBirch: '#b6b99a', treePine: '#768c90', treeBlossom: '#e1b6c8', moss: '#9ea590', pine: '#768c90', pineDark: '#5f7379',
      roofRed: '#c2848f', roofBlue: '#8e97b8', roofMoss: '#a5a98e', roofPlum: '#9a7fa6', roofSand: '#ddb3a4',
      hill1: '#cdbcd6', hill2: '#bfb3c8', hill3: '#aaa99a', treeline: '#94958a', haze: '#f2e4ea',
    },
    sky: [[0, '#7d74ab', '#b9a6cc'], [0.2, '#8f7bb0', '#e0aebf'], [0.27, '#b2a2c8', '#f3c8c2'], [0.4, '#a3b2dc', '#efe2ee'],
      [0.62, '#a3b2dc', '#efe2ee'], [0.76, '#a68cbc', '#eab0b8'], [0.84, '#7f72aa', '#cda2be'], [1, '#7d74ab', '#b9a6cc']],
    night: [128, 112, 176, 0.82],
  },
  moss: {
    key: '#f4e9ae', shadeCol: '#2c4852', chroma: 1.2,
    name: 'Mossgrove', sw: ['#7f9e7c', '#b98674', '#7d9aa6', '#e9ebdd'],
    pal: {
      grass: '#97ad88', grass2: '#859d7a', grass3: '#6f876c', grassLight: '#bccaa2', groundFar: '#adbd96', groundNear: '#7d9474', topFar: '#7f9178', topMid: '#8ea47f',
      treeOak: '#7f9e7c', treeAutumn: '#c9a777', treeBirch: '#9bb283', treePine: '#5f8582', treeBlossom: '#d9c0b8', moss: '#7f9e7c', pine: '#5f8582', pineDark: '#4c6b6c',
      roofRed: '#b98674', roofBlue: '#7d9aa6', roofMoss: '#8ea27c', roofPlum: '#9888a8', roofSand: '#ccae88',
      hill1: '#b1bfc6', hill2: '#9eb3ad', hill3: '#8fa688', treeline: '#738f76', haze: '#e9ebdd',
    },
    sky: [[0, '#7c86ac', '#b1b7cc'], [0.2, '#8789ae', '#d4b8bc'], [0.27, '#9fb2c4', '#ead2bc'], [0.4, '#a6c2c8', '#e9ebdd'],
      [0.62, '#a6c2c8', '#e9ebdd'], [0.76, '#9a98b8', '#e2bca6'], [0.84, '#7e80a8', '#c4aab8'], [1, '#7c86ac', '#b1b7cc']],
    night: [120, 130, 170, 0.82],
  },
  ember: {
    key: '#ffcca4', shadeCol: '#5c2c46', chroma: 1.12,
    name: 'Apricot Ember', sw: ['#e08f7a', '#eab084', '#b3b48c', '#fae2d0'],
    pal: {
      grass: '#b3b48c', grass2: '#a1a37f', grass3: '#8a8e72', grassLight: '#d6d1a8', groundFar: '#cfc59e', groundNear: '#9c9b7b', topFar: '#9e9683', topMid: '#ada987',
      treeOak: '#c2a882', treeAutumn: '#eaa985', treeBirch: '#c8c08e', treePine: '#7e938a', treeBlossom: '#f2c4b4', moss: '#aaa57f', pine: '#7e938a', pineDark: '#667a74',
      roofRed: '#e08f7a', roofBlue: '#8aa0b0', roofMoss: '#b8a77c', roofPlum: '#b48aa0', roofSand: '#eab084',
      hill1: '#e2c0b8', hill2: '#d4b6ac', hill3: '#bcae8e', treeline: '#a39d80', haze: '#fae2d0',
    },
    sky: [[0, '#8a7aaa', '#cfa8c0'], [0.2, '#a284ae', '#f6b4a4'], [0.27, '#d0aebe', '#fdcaa4'], [0.4, '#c6ccd0', '#fae2d0'],
      [0.62, '#c6ccd0', '#fae2d0'], [0.76, '#c890a8', '#fbb08e'], [0.84, '#9478aa', '#eaa2a2'], [1, '#8a7aaa', '#cfa8c0']],
    night: [156, 124, 168, 0.78],
  },
};
// kingdom locations: each province repaints the land under the chosen palette
export const BIOMES = {
  vale: { pal: {}, sky: null },
  coast: {
    pal: { grass: '#a9bba0', grass2: '#97ab92', grass3: '#83998a', grassLight: '#cfd8bd', groundFar: '#c9cdb0', groundNear: '#93a690', topFar: '#90a296', topMid: '#a0b29a',
      hill1: '#b5c9d6', hill2: '#a3c1c6', hill3: '#a2b8a2', treeline: '#86a294', haze: '#eef0ea', road: '#ece2cc', road2: '#d8c7a6', dirt: '#d6c3a4', water: '#93c4cf', waterDeep: '#77abb9' },
    sky: ['#bcdde6', 0.28],
  },
  dune: {
    pal: { grass: '#d4c49a', grass2: '#c7b58b', grass3: '#b19f7c', grassLight: '#e6d8b0', groundFar: '#dccb9f', groundNear: '#bda780', topFar: '#b9a985', topMid: '#c8b68e',
      moss: '#a9a879', treeOak: '#a8ad7e', treeBirch: '#b8b585', treePine: '#8f9b78', pine: '#8f9b78', pineDark: '#77836a', treeBlossom: '#e8b9a0', treeAutumn: '#d9a878',
      hill1: '#e3c7a8', hill2: '#d8b896', hill3: '#c9b38a', treeline: '#a9a67e', haze: '#f6e6cc', road: '#efdcbb', road2: '#dcc39b', dirt: '#cfae86', water: '#9cc9c4', wheat: '#e2c27e' },
    sky: ['#f3d2a6', 0.3],
  },
  tundra: {
    pal: { grass: '#c0cfcd', grass2: '#aebfbe', grass3: '#93a8ab', grassLight: '#e2ebe8', groundFar: '#d3dfdc', groundNear: '#98adae', topFar: '#a9b6b6', topMid: '#b8c4c1',
      treePine: '#7d989c', pine: '#7d989c', pineDark: '#667f86', treeOak: '#9db1ad', treeBirch: '#b8c6be', treeBlossom: '#d9d3e4', treeAutumn: '#b9b3c9', moss: '#9fb3ad',
      hill1: '#d0d6e6', hill2: '#c2cdd9', hill3: '#b7c4c4', treeline: '#8ea3a4', haze: '#eef0f3', water: '#b8d3db', waterDeep: '#9dbfcb', wheat: '#d9d3bd' },
    sky: ['#cfdcec', 0.3],
  },
};
export let biomeId = 'vale';
export const PAL = {};
export let theme = THEMES.meadow, themeId = 'meadow', themeGen = 0;
export let seasonId = 1;   // 0 spring, 1 summer, 2 autumn, 3 winter
// seasons are layered over the chosen palette: fresher greens and blossom in spring,
// warm canopies in autumn, frost and snow in winter
function seasonal(P, sn, top = false) {
  const m = (k, c, t) => { P[k] = mixHex(P[k], c, t); };
  P.snow = null;
  if (sn === 0) {
    m('treeOak', P.grassLight, 0.22); m('treeBirch', P.grassLight, 0.25); m('grass', P.grassLight, 0.12); m('groundFar', P.grassLight, 0.15);
  } else if (sn === 2) {
    m('treeOak', P.autumn, 0.7); m('treeBirch', P.mustard, 0.5); m('treeBlossom', P.coral, 0.35); m('moss', P.autumn, 0.3);
    for (const k of ['grass', 'grass2', 'groundFar', 'groundNear', 'topMid']) m(k, P.wheat, 0.34);
    m('grass3', P.autumn, 0.14); m('treePine', P.moss, 0.12);
  } else if (sn === 3) {
    // from above, frost stays a light dusting so the map keeps its contrast
    const f = top ? 0.6 : 0.82;
    for (const k of ['grass', 'grass2', 'grass3', 'grassLight', 'groundFar', 'groundNear', 'topFar', 'topMid']) m(k, '#f4f1ee', (k === 'grass3' ? 0.35 : 0.55) * f);
    for (const k of ['treeOak', 'treeBirch', 'treeAutumn', 'treeBlossom', 'moss', 'sage']) { m(k, '#a9b8da', 0.36 * f); m(k, '#f4f4fa', 0.22 * f); }
    m('treePine', '#f6f3f0', 0.15); m('pine', '#f6f3f0', 0.15);
    for (const k of ['hill1', 'hill2', 'hill3', 'treeline']) m(k, '#f4f1ee', 0.35);
    m('water', '#eef3f4', 0.55); m('waterDeep', '#e2eaee', 0.5); m('wheat', P.stone, 0.5); m('wheat2', P.stone, 0.5);
    // the road stays a trodden, warmer track through the snow so it never vanishes
    m('road', P.wood, 0.2); m('road2', P.wood2, 0.2);
    P.snow = '#fbf9f6';
    for (const k of ['pineDark', 'treeline', 'woodDark']) P[k] = retune(P[k], { l: -0.035 });
  }
}
// ---------- harmony: every palette is tuned as one family, not as a bag of swatches ----------
// foliage and land gain chroma and value range (shadows deepen, lights glow), accents sit at the same
// saturation as their surroundings, and all of it leans toward the palette's own key light and shadow hue.
const G_LAND = ['grass', 'grass2', 'grass3', 'grassLight', 'groundFar', 'groundNear', 'topFar', 'topMid', 'moss', 'forest', 'pine', 'pineDark', 'treeOak', 'treePine', 'treeBlossom', 'treeBirch', 'treeAutumn', 'hill1', 'hill2', 'hill3', 'treeline'];
const G_ACCENT = ['roofRed', 'roofBlue', 'roofMoss', 'roofPlum', 'roofSand', 'coral', 'mustard', 'lavender', 'sage', 'rose', 'teal', 'peach', 'gold', 'goldDark', 'ember', 'blossom', 'blossomDark', 'autumn', 'sky', 'water', 'waterDeep'];
const G_STRUCT = ['stone', 'stone2', 'stoneDark', 'wood', 'wood2', 'woodDark', 'plaster', 'plaster2', 'wall1', 'wall2', 'wall3', 'wall4', 'road', 'road2', 'dirt', 'wheat', 'wheat2', 'wheatHead', 'skin', 'skin2', 'skin3', 'gloom', 'gloom2', 'mist'];
function harmonize(P, th, light, dark) {
  const ch = th.chroma || 1.1;
  for (const k of G_LAND) {
    if (!P[k]) continue;
    const L = toLab(P[k])[0];
    const lit = clamp((L - 0.66) / 0.2), shd = clamp((0.66 - L) / 0.25);
    P[k] = retune(P[k], { c: ch, l: (L - 0.7) * 0.22, to: lit > shd ? light : dark, t: lit > shd ? 0.1 * lit : 0.16 * shd });
  }
  for (const k of G_ACCENT) if (P[k]) P[k] = retune(P[k], { c: ch * 0.98, to: light, t: 0.06 });
  for (const k of G_STRUCT) {
    if (!P[k]) continue;
    const L = toLab(P[k])[0], lit = clamp((L - 0.7) / 0.2), shd = clamp((0.62 - L) / 0.3);
    P[k] = retune(P[k], { c: 1.06, to: lit > shd ? light : dark, t: lit > shd ? 0.09 * lit : 0.2 * shd });
  }
  P.groundNear = retune(P.groundNear, { l: -0.025, to: dark, t: 0.12 });
  P.grass3 = retune(P.grass3, { l: -0.015, to: dark, t: 0.1 });
  P.ink = retune(P.ink, { to: dark, t: 0.35 });
  P.haze = retune(P.haze, { c: 1.1, to: light, t: 0.3 });
}
const skyCache = new Map();
function gradedSky(id, th) {
  if (skyCache.has(id)) return skyCache.get(id);
  const ch = th.chroma || 1.1;
  const out = th.sky.map(([u, z, h]) => [u, retune(z, { c: ch * 1.08, l: -0.02, to: th.shadeCol, t: 0.06 }), retune(h, { c: ch * 1.06, to: th.key, t: 0.2 })]);
  skyCache.set(id, out);
  return out;
}
export let topView = false;
export function applyTheme(id, sn = seasonId, bi = biomeId, top = topView) {
  topView = top;
  themeId = THEMES[id] ? id : 'meadow';
  biomeId = BIOMES[bi] ? bi : 'vale';
  const B = BIOMES[biomeId];
  // the province tints the sky; the palette keeps its own character underneath
  const TH = THEMES[themeId], baseSky = gradedSky(themeId, TH);
  theme = B.sky ? { ...TH, sky: baseSky.map(([u, z, h]) => [u, mixHex(z, B.sky[0], B.sky[1] * 0.6), mixHex(h, B.sky[0], B.sky[1])]) } : { ...TH, sky: baseSky };
  seasonId = sn;
  // the season bends the light itself: golden in autumn, silver-blue in winter
  LIGHT_HEX = sn === 2 ? mixHex(TH.key, '#ffbe78', 0.3) : sn === 3 ? mixHex(TH.key, '#e4eeff', 0.5) : sn === 0 ? mixHex(TH.key, '#fff3d6', 0.25) : TH.key;
  SHADE_HEX = sn === 3 ? mixHex(TH.shadeCol, '#4a5a86', 0.3) : TH.shadeCol;
  shadeCache.clear(); litCache.clear();
  Object.assign(PAL, BASE, theme.pal);
  // the province repaints the land; from above it tints more lightly (its identity lives in the far margin)
  for (const k in B.pal) PAL[k] = mixHex(PAL[k] || B.pal[k], B.pal[k], top ? 0.5 : 0.7);
  seasonal(PAL, sn, top);
  harmonize(PAL, TH, LIGHT_HEX, SHADE_HEX);
  if (IW) { inkPalette(PAL, sn, SHADE_HEX); theme.sky = inkSky(theme.sky); }
  themeGen++;
  // the HUD and panels share the world's colours
  if (typeof document !== 'undefined') {
    const st = document.documentElement.style;
    for (const k of ['ink', 'cream', 'parchment', 'core', 'gold', 'coral', 'sage', 'lavender', 'rose', 'teal', 'peach', 'wood', 'stone2', 'haze', 'sky', 'mustard']) st.setProperty('--p-' + k, PAL[k]);
  }
}
applyTheme('meadow');
// colour that may be a palette key (villager clothes, roofs) or a literal
// literals (clothes, roofs, cosmetics) are drawn into the palette too: a hex is retuned toward the
// active key light and chroma so hand-picked colours never sit outside the world's saturation band
export const pc = (c) => {
  if (PAL[c]) return PAL[c];
  if (typeof c !== 'string' || c.length !== 7 || c[0] !== '#') return c;
  let v = litCache.get(c);
  if (!v) { v = retune(c, { c: (theme.chroma || 1.1) * 0.96, to: LIGHT_HEX, t: 0.05 }); litCache.set(c, v); }
  return v;
};
