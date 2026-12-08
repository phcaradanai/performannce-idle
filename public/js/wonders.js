import { cam, Pc, ZMAX, foregroundY } from './cam.js';
import { S, daylight, season, canAfford, pay, roadZ } from './world.js';
import { PAL, alpha, clamp, lerp, smooth, rand, TAU, mixHex, theme, themeGen } from './util.js';
import { note } from './insight.js';
import { sfx } from './audio.js';
import { cameos } from './cameos.js';
import { drawStagedRoad, drawStagedOverlay, drawStagedLabels, hitTestStaged, interactStaged } from './easter-eggs.js';
import './wonders-text.js';
import { RIG, OVERLOOK } from './artdir.js';
import { inkCol } from './inkwell.js';
import { contourWidth } from './contours.js';
import { drawRig } from './rig.js';
import { MODELS } from './models/index.js';

const ambient = ['moths', 'kites', 'seeds'];
const spectacles = Object.keys(cameos);
export const wonderKeys = [...spectacles, 'glassMoth'];
const duration = { moths: 13, kites: 19, seeds: 15, glassMoth: 20 };
const active = { ambient: null, show: null, notice: null, smallIn: 31, showIn: 55, glassIn: 320 };
const scenery = [
  { key: 'wreath', cost: { gold: 5000, wood: 850 }, spots: [7.2, 35, 57.9] },
  { key: 'lantern', cost: { gold: 9500, stone: 1500 }, spots: [15, 39.8, 64.7] },
  { key: 'bloom', cost: { gold: 18000, wood: 3000 }, spots: [18, 45.8, 69.4] },
  { key: 'bells', cost: { gold: 34000, wood: 2400, stone: 2200 }, spots: [22, 52.2, 73.8] },
  { key: 'moon', cost: { gold: 70000, stone: 6600 }, spots: [27.3, 60, 77.2] },
  { key: 'rook', cost: { gold: 140000, wood: 9000, stone: 4400 }, spots: [38.1, 67.9, 82.1] },
];
export const commissions = scenery;
export const beaconCost = { gold: 3800, wood: 350, stone: 250 };

export function commission(key) {
  const item = commissions.find((entry) => entry.key === key);
  if (!item) return false;
  if (Object.hasOwn(S.showpieces.owned, key)) {
    S.showpieces.owned[key] = !S.showpieces.owned[key];
    return true;
  }
  if (!canAfford(item.cost)) return false;
  pay(item.cost);
  S.showpieces.owned[key] = true;
  note('decor', key);
  return true;
}
export function lightBeacon() {
  if (S.showpieces.beacon || !canAfford(beaconCost)) return false;
  pay(beaconCost);
  S.showpieces.beacon = true;
  active.showIn = Math.min(active.showIn, rand(45, 105));
  return true;
}

function nextCameo(invited = false) {
  const recent = S.showpieces.recent.filter(key => Object.hasOwn(cameos, key));
  const lastRare = recent.findIndex(key => cameos[key].rare);
  const rare = invited || (lastRare === -1 && recent.length === 5) ||
    (recent.length >= 2 && lastRare !== 0 && lastRare !== 1 && Math.random() < .23);
  const pool = spectacles.filter(key => !!cameos[key].rare === rare);
  const fresh = pool.filter(key => !recent.includes(key));
  const available = fresh.length ? fresh : pool;
  const otherLane = available.filter(key => cameos[key].lane !== cameos[recent[0]]?.lane);
  const eligible = otherLane.length ? otherLane : available;
  const weights = eligible.map(key => {
    const base = S.seen[key] ? (cameos[key].staged ? 0.55 : 1) : (cameos[key].staged ? 1.25 : 3);
    const mod = ((key === 'comet' || key === 'fish' || key === 'saucer' || key === 'fireflyWhale' || key === 'moonRabbit' || key === 'broomWitch') && daylight() < .55) ||
      (key === 'halo' && S.day < .45) ||
      ((key === 'wyrm' || key === 'kiteDragon') && season() === 2) ||
      ((key === 'biplane' || key === 'paperBoat') && season() === 1) ? 2.4 : 1;
    return base * mod;
  });
  let draw = Math.random() * weights.reduce((a, b) => a + b, 0);
  return eligible.find((_, i) => (draw -= weights[i]) < 0) || eligible.at(-1);
}
const lightRecent = [];
function start(key, invited = false, startAge = 0) {
  const part = ambient.includes(key) ? 'ambient' : 'show';
  const flow = { key, part, age: startAge, time: duration[key], ...cameos[key], invited, seed: rand(0, TAU), dir: Math.random() < .5 ? 1 : -1 };
  active[part] = flow;
  if (part === 'ambient') {
    lightRecent.unshift(key);
    lightRecent.length = Math.min(lightRecent.length, 2);
  } else if (!flow.lane) record(flow);
  return flow;
}
function record(flow) {
  S.seen[flow.key] = (S.seen[flow.key] || 0) + 1;
  note('seen', flow.key, flow.lane ? 'cameo' : 'wonder');
  if (flow.lane) {
    if (flow.invited) S.showpieces.beacon = false;
    S.showpieces.recent = [flow.key, ...S.showpieces.recent.filter(k => k !== flow.key)].slice(0, 5);
    active.notice = { flow, remaining: flow.time - flow.age + (flow.rare ? 8 : 1) };
    if (flow.rare) sfx('cameo');
  }
}
export const currentWonder = () => active.show;
export const wonderOnGlass = () => !!(active.show || active.ambient);
export const wonderNotice = () => active.notice?.flow ||
  (active.show?.key === 'glassMoth' && active.show.age >= 1 && active.show.age < active.show.time - 1 ? active.show : null);
export const wonderDebug = {
  start(key, startAge = 0) { if (Object.hasOwn(duration, key) || Object.hasOwn(cameos, key)) return start(key, false, startAge); },
  get active() { return active; },
};

// Timed against the visible session; hidden windows do not consume a paid invitation.
export function updateWonders(dt, { busy = false, glass = false } = {}) {
  if (document.hidden) return;
  if (active.notice && (active.notice.remaining -= dt) <= 0) active.notice = null;
  for (const part of ['ambient', 'show']) {
    const item = active[part];
    if (!item) continue;
    item.age += dt;
    // Register the sighting when its silhouette has entered the canvas.
    if (item.lane && !item.sighted && (item.staged ? item.age >= 0.4 : item.age >= item.time * entryProgress(cameoSize(item)))) {
      item.sighted = true;
      record(item);
    }
    if (item.age >= item.time) active[part] = null;
  }
  active.smallIn -= dt; active.showIn -= dt; active.glassIn -= dt;
  if (busy || glass || active.show) return;
  if (S.showpieces.beacon && active.showIn <= 0) {
    start(nextCameo(true), true);
    active.showIn = rand(150, 300);
  } else if (active.glassIn <= 0 && (!S.showpieces.glassAt || Date.now() - S.showpieces.glassAt >= 18 * 60000)) {
    S.showpieces.glassAt = Date.now();
    start('glassMoth');
    active.glassIn = rand(1500, 2600);
    active.showIn = Math.max(active.showIn, 85);
  } else if (active.showIn <= 0) {
    start(nextCameo());
    active.showIn = Math.random() < .18 ? rand(320, 440) : rand(135, 280);
  } else if (!active.ambient && active.smallIn <= 0) {
    const available = ambient.filter(key => !lightRecent.includes(key));
    start(available[Math.floor(Math.random() * available.length)]);
    active.smallIn = rand(46, 115);
  }
}

// Soft gradients, ink edges and a few painted highlights tie foreground visits to the diorama.
const INK0 = '#504654';
let ink = INK0;
const cream = '#fff0cc', jade = '#70a292', brass = '#c89658', rose = '#ba777d', blue = '#819bb3';
// Visitors take on the kingdom's own light: highlights lean toward the biome's key light, darks and ink toward its
// shadow hue, so a courier or a saucer reads as painted with the same brushes as the cottages beside the road.
const toned = new Map();
let tonedGen = -1;
function tone(c, toward, t) {
  if (typeof c !== 'string' || c[0] !== '#' || c.length !== 7) return c;
  if (tonedGen !== themeGen) { toned.clear(); tonedGen = themeGen; ink = mixHex(INK0, theme.shadeCol, .42); }
  const k = c + toward + t;
  let v = toned.get(k);
  if (!v) toned.set(k, v = mixHex(c, toward, t));
  return v;
}
const lit = (c) => tone(c, theme.key, .09);
const shade = (c) => tone(c, theme.shadeCol, .14);
function oval(g, x, y, rx, ry, fill, rotation = 0) {
  g.beginPath(); g.ellipse(x, y, rx, ry, rotation, 0, TAU); g.fillStyle = fill; g.fill();
}
function shape(g, path, fill, edge = ink, width = .055) {
  const p = new Path2D(path);
  g.fillStyle = fill; g.fill(p);
  // the outline is a softened, tinted pencil line rather than a hard black contour
  if (edge) {
    const opacity = g.globalAlpha;
    g.strokeStyle = OVERLOOK && edge === ink ? inkCol() : edge;
    g.lineWidth = OVERLOOK ? contourWidth(1 / Math.hypot(g.getTransform().a, g.getTransform().b), Math.min(0.85, width / 0.055)) : width * .73;
    g.globalAlpha = opacity * .52; g.stroke(p); g.globalAlpha = opacity;
  }
}
function stroke(g, path, color, width) {
  g.strokeStyle = color; g.lineWidth = width; g.stroke(new Path2D(path));
}
function paint(g, a, b, top = -.8, bottom = .9) {
  const wash = g.createLinearGradient(-.66, top, .77, bottom);
  wash.addColorStop(0, lit(a));
  wash.addColorStop(.49, tone(a, b, .38));
  wash.addColorStop(1, shade(b));
  return wash;
}
function lamp(g, x, y, size, color, glow = .55) {
  const r = size * 1.95, wash = g.createRadialGradient(x, y, 0, x, y, r);
  wash.addColorStop(0, alpha(color, glow * 0.78));
  wash.addColorStop(0.38, alpha(color, glow * 0.24));
  wash.addColorStop(1, alpha(color, 0));
  oval(g, x, y, r, r, wash);
  oval(g, x, y, size, size, color);
}
function glint(g, x, y, r, col = cream, a = .85) {
  if (a <= .02) return;
  g.save(); g.translate(x, y);
  for (const [rad, fill] of [[r, alpha(col, a * .7)], [r * .52, alpha('#fffaf0', a)]]) {
    g.fillStyle = fill; g.beginPath();
    g.moveTo(0, -rad); g.quadraticCurveTo(0, 0, rad, 0);
    g.quadraticCurveTo(0, 0, 0, rad); g.quadraticCurveTo(0, 0, -rad, 0);
    g.quadraticCurveTo(0, 0, 0, -rad); g.fill();
  }
  g.restore();
}
function wing(g, side, power, bright, dark) {
  g.save();
  g.scale(side, power);
  shape(g, 'M0 .1 Q .28 -1.1 1.36 -1.08 Q 1.31 -.47 .94 -.24 Q 1.02 .33 .45 .53 Q .17 .52 0 .1Z', paint(g, bright, dark));
  stroke(g, 'M .15 .1 Q .55 -.42 1.18 -.88 M .34 -.04 Q .63 -.13 .92 -.22 M .44 .4 Q .5 .17 .67 .05', alpha(cream, .62), .045);
  g.restore();
}
function moth(g, t, glance = 0, power = 1) {
  for (const side of [-1, 1]) {
    wing(g, side, power, '#e5d2b3', '#aa849b');
    oval(g, side * .75, -.26 * power, .16, .13, '#866779', side * -.5);
    oval(g, side * .75, -.26 * power, .075, .062, '#e9c990');
  }
  oval(g, 0, .04, .17, .48, '#827080');
  oval(g, 0, -.24, .28, .24, '#dfbd9e');
  stroke(g, 'M-.09 -.42 Q-.14 -.67 -.42 -.7 M.09 -.42 Q.14 -.67 .42 -.7', ink, .035);
  const blink = t % 4.7 > 4.48 ? .025 : .085;
  for (const side of [-1, 1]) {
    oval(g, side * .11 + glance * .04, -.25, .065, blink, ink);
    if (blink > .03) oval(g, side * .11 + glance * .04 + .018, -.28, .018, .023, cream);
  }
}
function airship(g, t) {
  shape(g, 'M-1.82 -.36 C-1.6 -1.36 1.16 -1.48 1.72 -.52 C1.88 .33 -.96 .59 -1.82 -.36Z', paint(g, '#ebc18c', '#956879', -1.2, .35));
  shape(g, 'M-1.82 -.36 Q-.48 -.97 1.72 -.52 Q.8 .1 -.68 .17 Q-1.5 .1 -1.82 -.36Z', paint(g, '#d8b6a1', '#c18478'), ink, .035);
  stroke(g, 'M-1.22 -.03L-.72 .72 M1.02 -.05L.64 .72 M-.42 .19L-.29 .7 M.49 .16L.22 .7', ink, .045);
  shape(g, 'M-.88 .65H.91 L.48 1.02 H-.52Z', paint(g, '#9db6a1', '#567d77'));
  for (const x of [-.44, .02, .46]) lamp(g, x, .79, .053, cream, .32);
  shape(g, 'M-1.42 -.65 L-2.1 -.95 L-2.02 -.17 L-1.57 -.28Z', rose);
  oval(g, 1.23, .66, .075, .15 + .2 * Math.abs(Math.sin(t * 26)), alpha(cream, .65));
  stroke(g, 'M-.83 -.96 Q-.52 -.38 -.78 .07 M.49 -1.05 Q.75 -.71 .49 .01', alpha(cream, .65), .04);
}
function wheel(g, x, t) {
  oval(g, x, .37, .23, .23, ink);
  oval(g, x - .014, .347, .176, .17, lit('#67606c'));
  oval(g, x, .37, .126, .126, shade(brass));
  g.save(); g.translate(x, .37); g.rotate(t * 5);
  stroke(g, 'M-.14 0H.14 M0 -.14V.14', ink, .045);
  g.restore();
}
function tram(g, t, owl = false) {
  wheel(g, -.87, t); wheel(g, .91, t);
  shape(g, 'M-1.45 -.34 L-1.19 -.62H.96L1.47 -.22V.34H-1.45Z', paint(g, owl ? rose : '#87a28e', owl ? '#79596e' : '#456c66'));
  shape(g, 'M-1.52 -.54 Q-1.2 -.89 1.02 -.79 L1.33 -.49Z', paint(g, cream, '#ad7a61'));
  for (const x of [-.96, -.43, .10, .63]) {
    if (owl) { lamp(g, x, -.19, .12, cream, .35); oval(g, x, -.19, .045, .07, ink); }
    else {
      shape(g, `M${x - .17} -.48q.17 -.058 .34 0v.46h-.34Z`, shade(owl ? rose : '#466661'), '');
      shape(g, `M${x - .135} -.425q.135 -.035 .27 0v.36h-.27Z`, paint(g, '#f0deae', '#ad7c60', -.45, -.05), '');
    }
  }
  stroke(g, 'M-1.41 .14H1.42', brass, .075);
  lamp(g, 1.39, .02, .12, cream);
  if (!owl) { stroke(g, 'M.32 -.8L.02 -1.12', ink, .055); oval(g, .02, -1.15, .12, .1, brass); }
}
function dragon(g, t) {
  const y = (i) => Math.sin(t * 1.8 - i * .65) * .39;
  for (let i = 11; i >= 0; i--) {
    const x = 1.05 - i * .27, r = .28 - i * .017;
    oval(g, x, y(i), r * 1.54, r, i % 2 ? '#547f79' : jade, -.25);
    shape(g, `M${x - r} ${y(i) - r * .55} l${r * .28} ${-r * .8} l${r * .93} ${r * .55}Z`, '#d0ac71', '');
  }
  g.save(); g.translate(1.1, y(0));
  const flap = Math.sin(t * 4) * .18;
  shape(g, `M-.52 .06 Q-1.4 ${-1.34 + flap} -.14 -.42 Q .2 -.13 -.52 .06Z`, paint(g, cream, jade));
  shape(g, 'M-.16 -.17 Q.2 -.48 .45 -.13 Q.75 -.09 .74 .16 Q.24 .41 -.18 .22Z', paint(g, '#b4c09a', '#58877b'));
  stroke(g, 'M-.08 -.2Q-.22 -.51 -.47 -.48 M.12 -.26Q.09 -.56 -.17 -.6 M.53 .18Q.94 .2 .94 .47', cream, .06);
  oval(g, .32, -.11, .066, .086, ink);
  oval(g, .34, -.14, .02, .025, cream);
  g.restore();
}
function angel(g, t) {
  for (const side of [-1, 1]) wing(g, side, .83 + Math.sin(t * 3) * .17, '#fff1cf', '#a6b4bf');
  shape(g, 'M-.19 -.15Q-.12 .31 -.55 .92Q.13 1.14 .53 .58Q.3 .28 .19 -.15Z', paint(g, '#f0d8a6', '#928ca8'));
  oval(g, 0, -.35, .25, .26, '#b18468'); oval(g, .05, -.30, .19, .20, '#e5ba96');
  g.strokeStyle = cream; g.lineWidth = .065; g.beginPath(); g.ellipse(0, -.7, .32, .09, -.13, 0, TAU); g.stroke();
  lamp(g, .52, .03, .11, cream);
  stroke(g, 'M.13 -.10Q.3 .11 .51 .04', '#d7ac8e', .10);
}
function plane(g, t) {
  shape(g, 'M-1.7 -.1L-1.61 -.56 L-1.24 -.46 L-1.18 -.11 Q.3 -.53 1.26 -.21 L1.36 .15Q.41 .52 -1.7 -.1Z', paint(g, '#e5af92', '#a55f6e'));
  stroke(g, 'M-.52 -.43V.41 M.56 -.48V.4', ink, .055);
  shape(g, 'M-.92 -.57 Q-.72 -.73 .83 -.62 L.96 -.42 H-.82Z', paint(g, cream, rose));
  shape(g, 'M-.74 .31H.88L.8 .51H-.67Z', paint(g, '#d89d88', '#a45f68'));
  oval(g, 1.39, -.02, .08, .21 + .26 * Math.abs(Math.sin(t * 29)), alpha(cream, .7));
  oval(g, .04, -.28, .125, .12, '#574b5c');
}
function fish(g, t) {
  const swish = Math.sin(t * 6) * 0.17;
  shape(g, 'M-.29 -.09Q-.16 -.45 .12 -.37L.28 -.18Z', paint(g, '#8ac2cb', '#617da6'), '');
  shape(g, 'M-.1 .12Q.08 .37 .31 .26L.39 .069Z', paint(g, '#9dc6c2', '#67839f'), '');
  shape(g, `M-.42 0Q-.74 ${-.37 + swish} -.99 ${-.21 + swish}Q-.89 ${-.09 + swish} -.88 ${.045 + swish}Q-.89 ${.19 + swish} -1.03 ${.29 + swish}Q-.7 ${.37 + swish} -.42 .13Z`,
    paint(g, '#87b9c5', '#536d99'), '');
  shape(g, 'M-.61 .04Q-.14 -.47 .36 -.22Q.65 -.12 .59 .05Q.46 .34 .04 .27Q-.36 .20 -.61 .04Z', paint(g, '#b9e3d6', '#66829f', -.27, .34), alpha(ink, .61), .047);
  shape(g, 'M.25 .047Q.076 .006 -.03 .198Q.166 .243 .25 .047Z', paint(g, '#a5ced1', '#6889a8'), '');
  stroke(g, 'M-.29 -.073Q-.106 -.203 .14 -.177', alpha(cream, .66), .038);
  stroke(g, 'M.293 -.143Q.225 -.037 .31 .066', alpha('#516c78', .45), .043);
  oval(g, .43, -.079, .055, .066, ink); oval(g, .45, -.099, .019, .021, cream);
}

function motorbike(g, t) {
  wheel(g, -.91, t * 1.6); wheel(g, .96, t * 1.6);
  stroke(g, 'M-.91 .37L-.38 -.06H.34L.96 .37L.59 -.45H.36', '#615660', .13);
  shape(g, 'M-1.28 -.15L-.56 -.29L-.23 -.13Q.28 -.59 .68 -.28L.8 .01L.23 .26H-.44L-.72 .05Z', paint(g, '#f18b66', '#9c3e49'));
  stroke(g, 'M-.62 .16L-1.02 .14', cream, .076);
  shape(g, 'M-.49 -.25Q-.37 -.73 .03 -.74L.25 -.56L-.01 -.24Z', paint(g, '#7f837f', '#33414d'));
  stroke(g, 'M.02 -.59L.28 -.41L.53 -.42 M-.25 -.26L.15 .05L-.16 .19', '#47515d', .137);
  oval(g, .16, -.81, .25, .22, '#e18a69', .21);
  shape(g, 'M.13 -.91Q.39 -.96 .4 -.76L.19 -.76Z', '#3a4858', '');
  lamp(g, .77, -.19, .11, cream, .55);
}
function coupe(g, t) {
  wheel(g, -.95, t); wheel(g, .99, t);
  shape(g, 'M-1.55 .24L-1.61 -.2L-1.01 -.32Q-.76 -.83 -.2 -.86H.32L.95 -.38Q1.56 -.31 1.64 .02V.24H1.27Q1.03 -.12 .74 .24H-.68Q-.98 -.12 -1.22 .24Z', paint(g, '#f0be78', '#9e594a'));
  shape(g, 'M-.84 -.34Q-.58 -.74 -.18 -.74H.23L.73 -.36Z', paint(g, '#d3ede2', '#627c90'));
  stroke(g, 'M-.18 -.73L-.24 -.34 M-1.48 -.12Q-.17 .04 1.45 -.09', cream, .05);
  lamp(g, 1.52, -.04, .11, '#ffedb9', .55);
  oval(g, -1.5, .03, .07, .085, '#a1454d');
}
function courier(g, t) {
  wheel(g, -.8, t); wheel(g, .79, t);
  g.save(); g.rotate(Math.sin(t * 8) * .045);
  shape(g, 'M-1.31 -.49H.49L1.26 -.25L1.18 .27H-1.28Z', paint(g, '#cfac68', '#825955'));
  shape(g, 'M-1.2 -.46Q-1.12 -1.25 -.47 -1.22Q.16 -1.29 .36 -.46Z', paint(g, '#f2c987', '#a96e78'));
  stroke(g, 'M-.95 -.58Q-.89 -1.07 -.61 -1.15 M-.49 -.53Q-.43 -1 -.38 -1.15 M-1.17 .07H1.11', cream, .055);
  shape(g, 'M.26 -.45L.32 -.78L.61 -.91L.84 -.64L.79 -.29Z', paint(g, '#88ae91', '#436d68'));
  oval(g, .66, -.96, .2, .19, brass);
  stroke(g, 'M.15 -.91L.24 -1.43 M.24 -1.41Q.56 -1.48 .72 -1.32L.25 -1.19', '#c86663', .07);
  lamp(g, 1.04, -.28, .14, cream, .6);
  g.restore();
}
function runner(g, t, creature) {
  const phase = t * (creature ? 22 : 19);
  const dark = creature ? '#29416c' : '#673849';
  const body = creature ? '#457bb5' : '#bd4e4e';
  const highlight = creature ? '#9ad5e3' : '#ffce88';
  for (const side of [-1, 1]) {
    const stride = Math.sin(phase) * side;
    const knee = stride * .52;
    const foot = stride * .86 - .24;
    const lift = Math.max(0, Math.cos(phase) * side) * .54;
    stroke(g, `M-.24 .04L${knee} .33L${foot} ${.53 - lift}`, side < 0 ? dark : body, .16);
    stroke(g, `M${foot - .04} ${.53 - lift}h.25`, side < 0 ? body : highlight, .12);
  }
  if (creature) {
    shape(g, 'M.42 -.52L.05 -1.06L-.17 -.73L-.78 -.92L-.67 -.52L-1.22 -.51L-.92 -.22L-1.31 -.12Q-.71 .47 .22 .14L.52 -.12Z', paint(g, highlight, body));
    shape(g, 'M.13 -.35Q.58 -.43 .91 -.18Q.7 .04 .28 .02L.09 -.12Z', '#e9c9ac');
    oval(g, .88, -.2, .105, .075, dark);
    oval(g, .45, -.4, .074, .099, dark, .22);
    stroke(g, 'M-.82 -.12Q-.35 .06 .13 -.08', '#596b9c', .095);
  } else {
    shape(g, 'M-.58 -.01Q-.54 -.47 .01 -.61L.4 -.48Q.33 -.12 -.18 .2Z', paint(g, '#e17f62', body));
    shape(g, 'M.07 -.65Q.1 -1.04 .48 -1.04Q.79 -.99 .78 -.69L.58 -.55L.36 -.48Z', paint(g, '#ed986e', body));
    stroke(g, 'M.38 -.84L.75 -.8', '#493f55', .12);
    const swing = Math.sin(phase) * .24;
    stroke(g, `M.05 -.42L${.33 - swing} -.18L${.68 - swing} -.42`, dark, .15);
    stroke(g, 'M.05 -.55L-.19 -.3L-.04 -.32L-.34 -.06', highlight, .075);
    shape(g, `M.25 -.53Q-.44 ${-.61 + swing} -1.23 -.72L-.95 -.5L-1.32 -.37Q-.56 -.32 .25 -.42Z`, paint(g, '#ffd280', '#bc5d54'), '');
  }
}
function helicopter(g, t) {
  shape(g, 'M-1.74 -.23L-.45 -.34Q-.09 -.65 .44 -.59Q1.09 -.57 1.41 .02L1.2 .24H-.35L-.63 .02L-1.76 -.1L-1.93 -.56L-1.69 -.56Z', paint(g, '#eed7a7', '#b36158'));
  shape(g, 'M.43 -.49Q1.01 -.48 1.28 -.04L.79 .02L.34 -.06Z', paint(g, '#c4e1da', '#597286'));
  stroke(g, 'M-.32 .21L-.22 .44M.74 .22L.8 .44M-.53 .42Q.02 .54 1.15 .42 M.07 -.56V-.81', ink, .075);
  const rotor = 1.17 + Math.sin(t * 41) * .52;
  oval(g, .07, -.82, rotor, .055, alpha('#ebebd6', .7));
  stroke(g, `M${.07 - rotor} -.82H${.07 + rotor}`, ink, .06);
  oval(g, -1.76, -.24, .18, .046 + .11 * Math.abs(Math.sin(t * 35)), ink);
  if (Math.sin(t * 7) > .1) lamp(g, -.45, .16, .081, '#ffb46f', .74);
}
function saucer(g, t, u) {
  const pulse = smooth(clamp(1 - Math.abs(u - .56) * 6));
  if (pulse > 0) {
    const beam = g.createLinearGradient(0, .23, 0, 1.21);
    beam.addColorStop(0, alpha('#b8ffe0', pulse * .53));
    beam.addColorStop(1, alpha('#b8ffe0', 0));
    shape(g, 'M-.4 .23H.4L.94 1.21H-.94Z', beam, '');
  }
  shape(g, 'M-.77 -.16Q-.59 -.85 0 -.84Q.6 -.83 .77 -.16Z', paint(g, '#e0ffdb', '#518d91'));
  oval(g, -.19, -.53, .24, .08, alpha(cream, .65), -.34);
  shape(g, 'M-1.65 .05Q-1.38 -.32 0 -.35Q1.4 -.32 1.65 .05Q1.27 .51 0 .49Q-1.26 .51 -1.65 .05Z', paint(g, '#c3d9b5', '#4f637e', -.36, .49));
  stroke(g, 'M-1.51 .04Q0 .3 1.51 .04', '#c9f2d7', .065);
  for (let i = -3; i <= 3; i++) lamp(g, i * .39, .29 - i * i * .011, .055, '#ccffb9', .37 + .42 * Math.max(0, Math.sin(t * 8 - i)));
}
function flyingHero(g, t) {
  const ripple = Math.sin(t * 11) * .17;
  shape(g, `M.52 -.27Q-.54 -.51 -1.99 ${-.49 + ripple}Q-1.49 -.1 -1.94 ${.25 + ripple}Q-.67 .33 .52 .03Z`, paint(g, '#eaae66', '#a15e63'));
  stroke(g, 'M.23 -.17Q-.6 -.24 -1.64 -.27', alpha(cream, .63), .053);
  shape(g, 'M-.95 .05Q-.24 -.38 .56 -.24L.79 .02Q.44 .45 -.2 .29L-.93 .31L-1.27 .25L-1.27 .11Z', paint(g, '#8fbbaa', '#3d6571'));
  oval(g, .66, -.26, .25, .25, '#c48f71', .3);
  shape(g, 'M.45 -.18Q.36 -.52 .68 -.55Q.88 -.55 .96 -.27L.77 -.24L.64 -.37Z', '#50506a');
  shape(g, 'M.37 -.01L.69 -.04L1.47 -.15Q1.71 -.09 1.57 .08L.6 .21L.28 .15Z', paint(g, '#b4cbb0', '#627e92'));
  stroke(g, 'M.09 .02L-.1 .18M1.35 -.11L1.39 .06', cream, .065);
}

// ---- 10 new crafted cameos ----
function steamTrain(g, t) {
  for (const x of [-1.2, -.4, .5, 1.15]) wheel(g, x, t * 1.1);
  // coal tender + sage boiler
  shape(g, 'M-1.58 -.18H-.58V.26H-1.58Z', paint(g, '#8a6d62', '#52424a'));
  shape(g, 'M-.55 -.38H.28V.26H-.55Z', paint(g, '#c27972', '#7a4950'));
  shape(g, 'M.15 -.3Q.65 -.35 1.31 -.3Q1.58 -.25 1.53 .03Q1.52 .24 1.31 .26H.15Z', paint(g, '#a0b99e', '#4b6e68', -.32, .29));
  stroke(g, 'M1.25 -.29Q1.39 -.1 1.27 .24', alpha(cream, .46), .043);
  shape(g, 'M-.63 -.54H.35L.2 -.38H-.5Z', paint(g, cream, brass));
  shape(g, 'M.96 -.3V-.88H1.24V-.3Z', paint(g, '#6a5d66', ink));
  shape(g, 'M.88 -.98H1.32L1.24 -.84H.96Z', brass);
  shape(g, 'M1.36 .08L1.66 .26H1.36Z', rose);
  lamp(g, 1.4, -.12, .11, cream, .6);
  for (let i = 0; i < 4; i++) {
    const u = (t * .8 + i / 4) % 1;
    oval(g, 1.0 - u * 1.9, -1.08 - u * .85, .14 + u * .24, .1 + u * .14, alpha('#f7f0e4', (1 - u) * .55));
  }
}
function noodleCart(g, t) {
  wheel(g, -.88, t); wheel(g, .86, t);
  shape(g, 'M-1.15 -.35H1.05L.95 .28H-1.08Z', paint(g, '#d8a672', '#8f5d47'));
  shape(g, 'M-1.22 -1.35H1.12L1.02 -1.02H-1.14Z', paint(g, '#e47a6c', '#9e4747'));
  stroke(g, 'M-1.02 -1.02V-.35M.95 -1.02V-.35', '#785645', .08);
  lamp(g, -.72, -.88, .12, '#ffcf88', .75);
  lamp(g, .68, -.88, .12, '#ffcf88', .75);
  oval(g, 0, -.42, .32, .14, '#6a5b64');
  for (let i = 0; i < 3; i++) {
    const u = (t * .7 + i / 3) % 1;
    oval(g, -.12 + Math.sin(t * 3 + i) * .08, -.55 - u * .55, .1 + u * .08, .08 + u * .06, alpha(cream, (1 - u) * .5));
  }
}
function pennyFarthing(g, t) {
  // huge front spoked wheel + tiny rear wheel + rider in waistcoat
  const r = .58, cx = .38;
  g.strokeStyle = ink; g.lineWidth = .07;
  g.beginPath(); g.arc(cx, .02, r, 0, TAU); g.stroke();
  for (let i = 0; i < 6; i++) {
    const a = t * 4 + i * Math.PI / 3;
    stroke(g, `M${cx} .02L${cx + Math.cos(a) * r} ${.02 + Math.sin(a) * r}`, alpha(brass, .7), .035);
  }
  wheel(g, -.78, t * 2);
  stroke(g, `M-.78 .35Q-.35 -.15 ${cx} -.55L${cx + .08} -.78`, '#6e584e', .085);
  shape(g, 'M-.35 -.42L-.08 -.92L.28 -.84L.1 -.34Z', paint(g, '#96b49d', '#4c6d67'));
  oval(g, .15, -1.08, .21, .21, '#dfba9a');
  shape(g, 'M-.08 -1.24H.42L.32 -1.52H0Z', '#5a4e5e');
}
function catBus(g, t) {
  const sw = Math.sin(t * 7) * .12;
  // padded paws scuttling smoothly
  for (const [px, ph] of [[-1.1, 0], [-.5, 1.5], [.3, .8], [.95, 2.3]]) {
    const lift = Math.max(0, Math.sin(t * 14 + ph)) * .16;
    oval(g, px, .46 - lift, .17, .12, '#d89b62');
  }
  shape(g, `M-1.55 -.15Q-2.35 ${-.55 + sw} -2.55 ${-.2 + sw}Q-2.05 .12 -1.45 .08Z`, paint(g, '#e49f66', '#9e5c42'));
  shape(g, 'M-1.58 -.45Q-.95 -.9 .55 -.85Q1.48 -.82 1.62 -.22Q1.64 .38 .85 .42H-1.28Q-1.65 .35 -1.58 -.45Z', paint(g, '#f0be7a', '#b56e4c'));
  for (const sx of [-.9, -.35, .2]) oval(g, sx, -.62, .13, .22, alpha('#8d5646', .58));
  for (const wx of [-.85, -.3, .25, .75]) {
    shape(g, `M${wx - .15} -.42h.3v.38h-.3Z`, paint(g, '#fff6d6', '#e2ad58'), ink, .04);
  }
  // expressive glowing cat-eyes + cheerful crescent grin
  oval(g, 1.30, -.46, .085, .075, '#fff6c8'); oval(g, 1.48, -.44, .075, .07, '#fff6c8');
  oval(g, 1.31, -.46, .025, .055, ink); oval(g, 1.49, -.44, .022, .05, ink);
  stroke(g, 'M1.18 -.18Q1.38 -.04 1.56 -.18', '#fff4d4', .048);
  shape(g, 'M.9 -.78L1.18 -1.16L1.35 -.72Z', '#e49f66');
  shape(g, 'M1.25 -.74L1.52 -1.1L1.58 -.62Z', '#e49f66');
  lamp(g, 1.48, -.28, .12, '#fff4b0', .85);
  glint(g, 1.54, -.28, .18, '#fffaf0', .75);
}
function broomWitch(g, t) {
  const bob = Math.sin(t * 4) * .08, sw = Math.sin(t * 6) * .08;
  stroke(g, `M-1.45 ${.12 + bob}L1.35 ${-.08 + bob}`, '#876049', .09);
  shape(g, `M-1.92 ${.04 + bob}L-1.28 ${.06 + bob}L-1.35 ${.22 + bob}L-1.88 ${.3 + bob}Z`, paint(g, '#e0ba72', '#a67b42'));
  // streaming starry cloak behind witch
  shape(g, `M-.22 ${-.26 + bob}Q-.95 ${-.15 + bob + sw} -1.42 ${-.02 + bob - sw}Q-.85 ${.16 + bob} -.25 ${.12 + bob}Z`, paint(g, '#7c629e', '#46385e'), '');
  shape(g, `M-.52 ${-.25 + bob}Q-.05 ${-.55 + bob} .45 ${-.18 + bob}L.25 ${.12 + bob}Q-.25 .24 -.65 .18Z`, paint(g, '#9a7eb8', '#52436e'));
  oval(g, .28, -.42 + bob, .2, .2, '#e8c4a6');
  shape(g, `M-.08 ${-.52 + bob}L.66 ${-.52 + bob}L.12 ${-1.15 + bob}Z`, paint(g, '#7c629e', '#46385e'));
  stroke(g, `M.04 ${-.58 + bob}H.50`, brass, .05);
  lamp(g, 1.38, .02 + bob, .12, '#ffe49e', .85);
  glint(g, 1.38, .02 + bob, .24, '#fffaf0', .82);
  for (let i = 0; i < 3; i++) {
    const u = (t * .9 + i / 3) % 1;
    glint(g, -0.5 - u * 1.4, -.12 + bob + Math.sin(u * 5 + i) * .16, .14 * (1 - u * .4), cream, (1 - u) * .78);
  }
}
function paperBoat(g, t) {
  g.save(); g.rotate(Math.sin(t * 2.5) * .068);
  shape(g, 'M-1.16 -.063Q0 .071 1.16 -.08L.78 .393Q0 .475 -.84 .382Z', paint(g, '#dfd5c2', '#ae9d8f', -.16, .49), alpha(ink, .55), .044);
  shape(g, 'M-.65 -.019L-.16 -.76Q-.06 -.881 .04 -.764L.57 -.004Z', paint(g, '#fff4db', '#d1bca6', -.85, .13), '', .035);
  shape(g, 'M-.125 -.751L.571 -.009L.159 .022Z', paint(g, '#efdfd0', '#b9a8ac', -.72, .14), '', .035);
  shape(g, 'M-1.157 -.06Q-.46 .14 .0 .213Q.52 .101 1.157 -.078L.78 .393Q0 .52 -.84 .382Z', paint(g, cream, '#ceb9a1', .024, .53), alpha(ink, .50), .044);
  stroke(g, 'M-1.095 -.015Q-.482 .164 0 .237Q.555 .116 1.094 -.015', alpha(rose, .64), .044);
  g.restore();
}

function kiteDragon(g, t) {
  for (let i = 9; i >= 0; i--) {
    const phase = t * 2.6 - i * .58;
    const y = Math.sin(phase) * .22, x = .77 - i * .26, r = .25 - i * .015;
    g.save(); g.translate(x, y); g.rotate(Math.cos(phase) * .24); g.scale(r, r);
    shape(g, 'M-1.31 0Q-.24 -1.35 .72 -.86Q1.15 -.63 1.16 0Q1.16 .73 .64 .87Q-.32 1.19 -1.31 0Z',
      paint(g, i % 2 ? '#efac8a' : '#f5cc85', i % 2 ? '#b75560' : '#c08459', -1, 1), '', .04);
    g.restore();
  }
  const hy = Math.sin(t * 2.6) * .22;
  g.save(); g.translate(0, hy);
  shape(g, 'M.51 -.09Q.43 -.46 .73 -.5L.85 -.58L.96 -.36Q1.25 -.38 1.33 -.04Q1.49 -.06 1.47 .079Q1.37 .234 1.01 .256Q.66 .28 .51 -.09Z', paint(g, '#efaa85', '#ad525e', -.46, .29), alpha(ink, .53), .046);
  shape(g, 'M.87 -.14Q.77 -.52 1.08 -.5L1.15 -.32Q.98 -.34 .87 -.14Z', paint(g, '#f5c17e', '#c47b5d'), '', .04);
  oval(g, 1.085, -.101, .062, .069, ink); oval(g, 1.105, -.122, .020, .021, cream);
  stroke(g, 'M1.124 .106Q1.299 .186 1.41 .089', alpha('#714657', .7), .045);
  g.restore();
}

function clockworkOwl(g, t) {
  const flap = Math.sin(t * 7) * .28;
  for (const sgn of [-1, 1]) {
    shape(g, `M0 -.12Q${sgn * .7} ${-.78 + flap} ${sgn * 1.32} ${-.35 + flap}Q${sgn * .85} ${.18} 0 .08Z`, paint(g, '#e4be7a', '#9c7244'));
  }
  oval(g, 0, -.04, .46, .54, '#c79656');
  oval(g, 0, .06, .3, .34, '#f5e2ba');
  for (const ex of [-.14, .14]) { oval(g, ex, -.24, .12, .12, cream); oval(g, ex, -.24, .05, .05, ink); }
  stroke(g, 'M-.15 .02L.15 .02M0 -.14V.18', '#8c6138', .05);
  // wind-up key on its back
  stroke(g, 'M0 -.58V-.82', brass, .07);
  oval(g, -.1, -.88, .09, .07, brass); oval(g, .1, -.88, .09, .07, brass);
}
function fireflyWhale(g, t) {
  const und = Math.sin(t * 1.6) * .12;
  shape(g, `M-1.55 ${.08 + und}Q-.95 -.62 .45 -.48Q1.55 -.36 1.75 .06Q1.45 .52 .25 .46Q-.85 .42 -1.55 ${.08 + und}Z`, paint(g, '#b4e4ec', '#5e88a6'));
  shape(g, `M-1.52 ${.08 + und}L-2.18 ${-.34 + und * 1.3}L-1.92 ${.08 + und}L-2.18 ${.46 + und * 1.3}Z`, paint(g, '#8cc8d8', '#4c7596'));
  shape(g, 'M-.55 .14Q.45 .48 1.55 .12Q.85 .55 -.25 .48Z', alpha(cream, .58), '');
  // sculpted pectoral fin + glowing ventral pleats + upper sheen
  shape(g, 'M.45 .20Q.15 .52 -.22 .46Q.08 .22 .35 .16Z', paint(g, '#a4dbe6', '#5e88a6'), '');
  stroke(g, 'M-.45 .24Q.25 .38 .85 .28 M-.30 .32Q.35 .44 .75 .35', alpha('#6f96b0', .48), .035);
  oval(g, .4, -.32, .45, .07, alpha('#ffffff', .45), .1);
  oval(g, 1.18, -.05, .062, .062, ink); oval(g, 1.16, -.07, .02, .02, cream);
  for (let i = 0; i < 4; i++) {
    const lx = -.7 + i * .52, ly = -.12 + Math.sin(t * 3 + i) * .08;
    lamp(g, lx, ly, .09, '#fff4b0', .8);
    glint(g, lx, ly, .22, '#fffaf0', .55 + .35 * Math.sin(t * 4 + i));
  }
  for (let i = 0; i < 4; i++) {
    const u = (t * .55 + i / 4) % 1;
    glint(g, -1.6 - u * 1.3, .06 + Math.sin(u * 4 + i * 2) * .25, .14 * (1 - u * .4), '#fff4b0', (1 - u) * .8);
  }
}
function moonRabbit(g, t) {
  const hop = Math.abs(Math.sin(t * 2.8)) * .16;
  // glowing golden crescent vessel + starlight glints + white moon rabbit with pestle
  shape(g, 'M-1.1 -.35Q-.35 .65 1.15 .05Q.25 .95 -1.1 -.35Z', paint(g, '#fff6cf', '#e4b968'));
  stroke(g, 'M-.82 .02Q-.15 .58 .82 .16', alpha('#ffffff', .65), .04);
  const fur = paint(g, '#fff6e8', '#a4a4b7', -.70 - hop, .23 - hop);
  oval(g, .05, -.15 - hop, .34, .26, fur);
  oval(g, .25, -.38 - hop, .2, .18, fur);
  oval(g, .16, -.66 - hop, .07, .22, fur, -.18);
  oval(g, .3, -.66 - hop, .07, .22, fur, .1);
  oval(g, .31, -.4 - hop, .038, .048, ink); oval(g, .30, -.41 - hop, .014, .016, '#ffffff');
  // wooden pestle bobbing gently
  const pest = Math.sin(t * 5.6) * .08;
  stroke(g, `M.38 ${-.12 - hop}L.50 ${-.32 - hop + pest}`, brass, .055);
  lamp(g, .05, -.18 - hop, .16, '#fff6cc', .55);
  glint(g, -.95, -.28, .22, '#fffaf0', .65 + .3 * Math.sin(t * 3.5));
  glint(g, 1.05, .02, .20, '#fff2b0', .65 + .3 * Math.cos(t * 3.5));
}

function cameoSize(flow) {
  const { W, H, ks } = cam;
  const size = Math.max(19, ks * (flow.rare ? 2.45 : 2.1));
  const room = flow.lane === 'ground' ? H * .19 : cam.view === 'top' ? (H - cam.baseY) * .65 : skyBand() * (flow.key === 'skiff' ? .31 : .37);
  return Math.min(size, flow.rare ? 65 : 56, W * .19, room);
}
const entryProgress = size => 2.85 * size / (cam.W + 6 * size);
const skyBand = () => cam.groundY - ZMAX * cam.k * cam.depthF - 6;
function position(flow, u, size) {
  const trip = flow.dir === 1 ? u : 1 - u;
  const x = lerp(-size * 3, cam.W + size * 3, trip);
  if (flow.lane === 'ground') return [x, foregroundY(x / cam.W) - size * .59];
  const drift = Math.sin(u * Math.PI) * Math.sin(flow.seed) * size * .25;
  const swing = Math.sin(u * 5 + flow.seed) * size * (flow.key === 'wyrm' ? .30 : .12);
  const dive = flow.key === 'sundiver' || flow.key === 'comet' ? (u - .5) * size * .82 : 0;
  const baseline = cam.view === 'top' ? Math.min(cam.H * .27, 100 + size * 1.13) : skyBand() * .53;
  return [x, baseline + drift + swing + dive];
}
function wake(g, flow, x, y, size, u) {
  const ground = flow.lane === 'ground';
  const fade = smooth(clamp((1 - u) * 10));
  g.save(); g.translate(x, y); g.scale(size * flow.dir, size);
  g.globalAlpha *= fade;
  if (ground) {
    const wet = S.weather.rain > .15, winter = season() === 3;
    const color = wet ? PAL.water : winter ? PAL.cream : PAL.dirt;
    for (let i = 0; i < 6; i++) {
      const p = (flow.age * (wet ? 3.2 : 2) + i / 6) % 1;
      oval(g, -1.10 - p * (flow.rare ? 2.7 : 1.75), .58 - Math.sin(p * Math.PI) * (wet ? .32 : .22) + Math.sin(i * 7) * .11,
        .07 + p * (wet ? .03 : .24), .035 + p * .073, alpha(color, (1 - p) * (wet ? .62 : .49)), wet ? -.43 : .12);
    }
    if (!wet) {
      // the road verge answers: petals, leaves or snow powder lifted by the passing wheels and settling behind it
      const sn = season(), fleck = sn === 0 ? PAL.blossom : sn === 2 ? PAL.autumn : sn === 3 ? PAL.cream : '#f3eec2';
      for (let i = 0; i < 5; i++) {
        const p = (flow.age * .7 + i * .21 + flow.seed * .1) % 1, reach = flow.rare ? 3.4 : 2.4;
        const fx = -1.0 - p * reach, fy = .5 - Math.sin(Math.min(1, p * 1.5) * Math.PI) * (.55 + (i % 3) * .2) + Math.sin(p * 9 + i * 2) * .06 * p;
        oval(g, fx, fy, .15, .085, alpha(fleck, (1 - p) * .95), p * 8 + i);
      }
    }
  }
  if (flow.rare || ['skiff', 'biplane', 'whirlybird', 'broomWitch', 'kiteDragon'].includes(flow.key)) {
    const strength = flow.rare ? .71 : .24;
    for (let i = 0; i < (flow.rare ? 5 : 2); i++) {
      const y = (i - 1) * .187 + Math.sin(flow.age * 7 + i) * .045;
      const tip = -1.15 - (i % 3) * .33, end = tip - (flow.rare ? 3.15 : 1.65) + (i % 2) * .64;
      const taper = g.createLinearGradient(end, 0, tip, 0);
      taper.addColorStop(0, alpha(flow.color, 0));
      taper.addColorStop(.64, alpha(flow.color, strength * .55));
      taper.addColorStop(1, alpha(flow.color, strength));
      shape(g, `M${end} ${y}Q${tip - .6} ${y - .12} ${tip} ${y - .045}L${tip - .13} ${y + .078}Z`, taper, '');
    }
    if (flow.key === 'boltRunner') {
      stroke(g, 'M-1.3 -.48L-2.02 -.27L-1.85 -.08L-3.12 .17', alpha('#ffe398', .79), .07);
    }
  }
  g.restore();
}
const cameoArt = {
  redline: motorbike, coupe, courier,
  tram: (g, t) => tram(g, t, false), owls: (g, t) => tram(g, t, true),
  quill: (g, t) => runner(g, t, true), boltRunner: (g, t) => runner(g, t, false),
  skiff: airship, wyrm: dragon, halo: angel, biplane: plane, fish,
  whirlybird: helicopter, saucer, sundiver: flyingHero,
  steamTrain, noodleCart, pennyFarthing, catBus, broomWitch, paperBoat, kiteDragon, clockworkOwl, fireflyWhale, moonRabbit,
  comet(g) {
    shape(g, 'M-1.95 .08Q-.76 -.31 .29 -.26Q.77 -.13 .59 .16Q.23 .46 -1.95 .08Z', paint(g, '#c6eff5', '#7082bb'));
    lamp(g, .32, .02, .23, '#effff2', .83);
  },
};
// in the vertical docks the camera looks down on the kingdom, so a rig is seen a little more from above
const rigPitchTop = (m) => Math.max(m.cam?.pitch ?? 0.16, 0.42);
// The Visual Lab's model workspace: the previous (flat) painter for a cameo, in the same unit space as its rig
export function cameoPainter(key) {
  const fn = cameoArt[key];
  return fn ? (g, t, u = 0.5) => { tone('#ffffff', '#ffffff', 0); g.lineJoin = 'round'; g.lineCap = 'round'; fn(g, t, u); } : null;
}
export const cameoSizeFor = (key) => cameoSize({ key, lane: cameos[key]?.lane || 'ground', rare: !!cameos[key]?.rare });
function paintCameoCopy(g, flow, i, f, x, y, scale, slope, vertical) {
  const { key, age, dir } = flow;
  const ground = flow.lane === 'ground';
  const rig = RIG && MODELS[key];
  tone('#ffffff', '#ffffff', 0);   // refresh the scene-tinted ink for this biome
  wake(g, flow, x, y, scale, f);
  g.save();
  g.translate(x, y); g.scale(scale * dir, scale);
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (ground) {
    oval(g, .14, .62, 1.59, vertical ? .20 : .15, alpha(theme.shadeCol, .19));
    oval(g, .01, .59, 1.19, vertical ? .108 : .081, alpha(theme.shadeCol, .23));
    g.rotate(slope + Math.sin(age * 12 + flow.seed) * (key === 'redline' ? .047 : .016));
  } else g.rotate(Math.sin(f * 7 + flow.seed) * (key === 'skiff' ? .065 : .15));
  if (rig) drawRig(g, rig, { t: age + i, pitch: vertical ? rigPitchTop(rig) : undefined, edgeDepth: ground ? 0 : 0.65 });
  else cameoArt[key](g, age + i, f);
  g.restore();
}

function drawShow(g, flow, hover) {
  const { key, age: t, time, dir } = flow;
  const u = t / time, vertical = cam.view === 'top';
  if (key === 'glassMoth') {
    const entry = smooth(clamp(u / .28)) * smooth(clamp((1 - u) / .2));
    const x = clamp(cam.W * (vertical ? .68 : .74) + (1 - entry) * cam.W * .25, 24, cam.W - 24);
    const y = cam.H - Math.min(27, cam.H * .13) + (1 - entry) * 50;
    const s = Math.min(cam.W * .18, cam.H * .19, 42) * (.58 + .42 * entry);
    if (entry <= 0) return;
    g.save(); g.translate(x, y); g.scale(s, s);
    g.globalAlpha = entry;
    lamp(g, 0, -.27, .5, '#fff1cc', .3);
    const look = hover.x >= 0 ? clamp((hover.x - x) / 100, -1, 1) : 0;
    moth(g, t, look, .78 + Math.sin(t * (entry < .98 ? 11 : 2.3)) * .19);
    for (let i = 0; i < 6; i++) {
      const rise = (t * .37 + i / 6) % 1;
      lamp(g, Math.cos(i * 2.2) * (1 + rise * .4), .33 - rise * 2, .031, cream, .52 * (1 - rise));
    }
    g.restore();
    return;
  }
  const size = cameoSize(flow);
  const ground = flow.lane === 'ground';
  const count = flow.copies || 1;
  const stagger = count > 1 ? Math.min(.12, size * (ground ? 3.5 : 1.7) / (cam.W + size * 6)) : 0;
  for (let i = count - 1; i >= 0; i--) {
    const f = (u - i * stagger) / (1 - (count - 1) * stagger);
    if (f < 0 || f > 1) continue;
    const [x, anchor] = position(flow, f, size);
    if (x < -size * 4 || x > cam.W + size * 4) continue;
    const y = anchor + (key === 'fish' ? Math.sin(i * 2 + t * 1.7) * size * .33 : 0);
    const sc = key === 'fish' ? size * (1.1 - i * .09) : size;
    const slope = ground ? Math.atan2(foregroundY((x + dir * 4) / cam.W) - foregroundY((x - dir * 4) / cam.W), 8) : 0;
    paintCameoCopy(g, flow, i, f, x, y, sc, clamp(slope, -.13, .13), vertical);
  }
}

// The fullscreen road runs through the world. Crossing cameos belong in the same depth pass as its trees and buildings.
export function collectGroundCameo(add) {
  const flow = active.show;
  if (!cam.perspective || flow?.lane !== 'ground' || flow.staged || flow.key === 'glassMoth') return;
  const count = flow.copies || 1, stagger = 0.042;
  const scale = cam.ks * (flow.rare ? 1.05 : 0.85);
  for (let i = count - 1; i >= 0; i--) {
    const f = (flow.age / flow.time - i * stagger) / (1 - (count - 1) * stagger);
    if (f <= 0 || f >= 1) continue;
    const wx = lerp(3, 95, flow.dir === 1 ? f : 1 - f), wz = roadZ(wx);
    const [x, groundY] = Pc(wx, wz);
    if (x < -scale * 5 || x > cam.W + scale * 5 || groundY < -scale * 3 || groundY > cam.H + scale * 3) continue;
    const [nx, ny] = Pc(wx + 0.5, roadZ(wx + 0.5));
    const slope = Math.atan2(ny - groundY, nx - x) * flow.dir;
    add(wx, wz, (g) => {
      g.save();
      g.globalAlpha *= smooth(clamp(Math.min(f, 1 - f) * 30));
      paintCameoCopy(g, flow, i, f, x, groundY - scale * .59, scale, slope, false);
      g.restore();
    });
  }
}
function drawAmbient(g, flow) {
  const t = flow.age, u = t / flow.time;
  const vertical = cam.view === 'top', fade = smooth(clamp(Math.min(u, 1 - u) * 8));
  const center = vertical ? cam.W * .5 : cam.W * (.21 + .57 * u);
  const base = vertical ? cam.H * (.82 - .6 * u) : cam.H * .56;
  const scale = clamp(cam.ks * .55, 4, 13);
  g.save(); g.globalAlpha = fade * .87;
  for (let i = 0; i < (flow.key === 'kites' ? 4 : 14); i++) {
    const x = center + Math.cos(i * 2.4 + t * .45) * (scale * (2 + i * .5));
    const y = base + Math.sin(i * 4.2 + t * .7) * scale * 2 - i * scale * .37;
    g.save(); g.translate(x, y); g.scale(scale, scale);
    if (flow.key === 'moths') { lamp(g, 0, 0, .17, '#f5d296', .4); g.scale(.3, .3); moth(g, t + i, 0, .65 + .3 * Math.sin(i + t * 11)); }
    else if (flow.key === 'kites') {
      stroke(g, 'M0 .3Q.26 .85 -.1 1.2Q-.37 1.4 -.24 1.77', '#dcb38f', .09);
      shape(g, 'M0 -.72L.43 -.14L0 .49L-.41 -.14Z', [rose, brass, jade, blue][i]);
      stroke(g, 'M0 -.61V.37 M-.33 -.14H.34', cream, .035);
    } else lamp(g, 0, 0, .09 + .06 * (i % 3), '#f7ebc8', .5);
    g.restore();
  }
  g.restore();
}
export function hasGroundCameo() {
  return !!(active.show?.lane === 'ground' && active.show?.key !== 'glassMoth' && (!cam.perspective || active.show.staged));
}
export function drawCameo(ctx, lane, hover) {
  if (active.show?.lane === lane) {
    if (active.show.staged) { if (lane === 'ground') drawStagedRoad(ctx, active.show, hover); }
    else if (lane !== 'ground' || !cam.perspective) drawShow(ctx, active.show);
  }
}
export function drawWonders(ctx, hover) {
  if (active.ambient && !active.show) drawAmbient(ctx, active.ambient);
  if (active.show?.staged) drawStagedOverlay(ctx, active.show, hover);
  else if (active.show?.key === 'glassMoth') drawShow(ctx, active.show, hover);
}
export function drawWonderLabels(ctx) {
  drawStagedLabels(ctx);
}
export function hitTestWonder(x, y) {
  return active.show?.staged ? hitTestStaged(active.show, x, y) : null;
}
export function interactWonder() {
  return active.show?.staged ? interactStaged(active.show) : false;
}

export function collectCommissions({ add }, t, night) {
  for (const { key, spots } of scenery) {
    if (!S.showpieces.owned[key]) continue;
    spots.forEach((x, i) => {
      const z = -2.25 - (i % 2) * .2;
      const s = cam.ks * 1.15, [px, py] = Pc(x, z, 0);
      if (px < -s * 2 || px > cam.W + s * 2 || py < -s || py > cam.H + s) return;
      add(x, z, (g) => {
        g.save(); g.translate(px, py); g.scale(s, s);
        oval(g, 0, .03, 1, .15, alpha(ink, .19));
        const sway = Math.sin(t * (1 + S.weather.wind) + i) * .15;
        if (key === 'wreath') {
          stroke(g, 'M-.81 .05V-.61 Q0 -1.64 .81 -.61V.05', PAL.woodDark, .16);
          for (const xx of [-.65, -.33, 0, .33, .65]) {
            const y = -1.04 + xx * xx * .72;
            shape(g, `M${xx - .15} ${y}h.3l${sway - .15} .37Z`, i % 2 ? PAL.rose : PAL.teal, '');
          }
        } else if (key === 'bloom') {
          for (let j = -3; j <= 3; j++) {
            const xx = j * .26, y = -.49 - (j * j % 5) * .15;
            stroke(g, `M${xx} 0Q${xx - .17} -.31 ${xx + sway} ${y}`, PAL.moss, .08);
            for (let petal = 0; petal < 5; petal++) oval(g, xx + sway + Math.cos(petal * TAU / 5) * .12, y + Math.sin(petal * TAU / 5) * .12, .10, .09, j % 2 ? PAL.rose : PAL.lavender);
            oval(g, xx + sway, y, .073, .073, PAL.gold);
          }
        } else {
          const col = key === 'moon' ? PAL.stone2 : PAL.woodDark;
          stroke(g, 'M0 .05V-1.13', col, .17);
          if (key === 'lantern') {
            stroke(g, 'M0 -.92H.57L.59 -.68', PAL.woodDark, .08);
            if (night > .2) lamp(g, .6, -.48, .25, cream, night * .7);
            shape(g, 'M.37 -.65Q.6 -.83 .82 -.65L.78 -.29H.42Z', paint(g, PAL.cream, PAL.peach));
            stroke(g, 'M.42 -.3H.79 M.39 -.64H.81', rose, .055);
          } else if (key === 'bells') {
            stroke(g, 'M-.6 -.95H.6 M-.46 -.91V-.5 M.46 -.91V-.46', col, .075);
            for (const sign of [-1, 1]) oval(g, sign * .46 + sway, -.43, .17, .24, brass, sway);
            oval(g, 0, -1.23, .24, .14, PAL.coral, sway);
          } else if (key === 'moon') {
            shape(g, 'M-.45 0 L-.33 -.87L0 -1.09L.35 -.84L.43 0Z', paint(g, PAL.stone, '#8e8595'));
            lamp(g, 0, -.84, .15, '#d6ece7', .22 + night * .38);
            stroke(g, 'M-.18 -.32 Q0 -.62 .18 -.32', PAL.cream, .055);
          } else {
            shape(g, 'M-.38 -.54V-1.13H.38V-.54Z', paint(g, cream, brass));
            shape(g, 'M-.54 -1.09L0 -1.54L.53 -1.09Z', paint(g, PAL.teal, jade));
            oval(g, 0, -.94, .13, .16, ink);
            stroke(g, 'M0 -1.42V-1.74', brass, .07);
            shape(g, `M0 -1.74Q.3 ${-1.89 + sway} .67 -1.68Q.29 -1.56 0 -1.57Z`, PAL.gold, '');
          }
        }
        g.restore();
      });
    });
  }
  if (S.showpieces.beacon) {
    const x = 20.8, z = -3.1, [px, py] = Pc(x, z, .7), sc = cam.ks;
    add(x, z, (g) => {
      g.save(); g.translate(px, py); g.scale(sc, sc);
      lamp(g, 0, -.2, .34 + Math.sin(t * 2) * .07, '#f9d487', .75);
      shape(g, 'M-.3 .6H.3L.19 .04H-.19Z', brass);
      g.restore();
    });
  }
}
