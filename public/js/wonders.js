import { cam, Pc } from './cam.js';
import { S, daylight, season, roadZ, canAfford, pay } from './world.js';
import { PAL, alpha, mixHex, clamp, lerp, smooth, rand, TAU } from './util.js';
import { note } from './insight.js';
import './wonders-text.js';

const ambient = ['moths', 'kites', 'seeds'];
const spectacles = ['skiff', 'tram', 'owls', 'wyrm', 'halo', 'comet', 'fish', 'biplane'];
export const wonderKeys = [...spectacles, 'glassMoth'];
const duration = { moths: 13, kites: 19, seeds: 15, skiff: 39, tram: 35, owls: 36, wyrm: 32, halo: 27, comet: 20, fish: 29, biplane: 28, glassMoth: 20 };
const active = { ambient: null, show: null, smallIn: 31, showIn: 105, glassIn: 320 };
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

function choice(pool, recent, count = {}) {
  const candidates = pool.filter(key => !recent.includes(key));
  const eligible = candidates.length ? candidates : pool;
  const weights = eligible.map(key => (count[key] ? 1 : 3) * (
    ((key === 'comet' || key === 'fish') && daylight() < .55) ||
    (key === 'halo' && S.day < .45) ||
    (key === 'wyrm' && season() === 2) ||
    (key === 'biplane' && season() === 1) ? 2.4 : 1));
  let draw = Math.random() * weights.reduce((a, b) => a + b, 0);
  return eligible.find((_, i) => (draw -= weights[i]) < 0) || eligible.at(-1);
}
const lightRecent = [];
function start(key) {
  const part = ambient.includes(key) ? 'ambient' : 'show';
  const flow = { key, part, age: 0, time: duration[key], seed: rand(0, TAU), dir: Math.random() > .35 ? 1 : -1 };
  active[part] = flow;
  if (part === 'ambient') {
    lightRecent.unshift(key);
    lightRecent.length = Math.min(lightRecent.length, 2);
  } else {
    S.seen[key] = (S.seen[key] || 0) + 1;
    note('seen', key, 'wonder');
    if (key !== 'glassMoth') S.showpieces.recent = [key, ...S.showpieces.recent.filter(k => k !== key)].slice(0, 5);
  }
  return flow;
}
export const currentWonder = () => active.show;
export const wonderDebug = {
  start(key) { if (Object.hasOwn(duration, key)) return start(key); },
  get active() { return active; },
};

// Timed against the visible session; hidden windows do not consume a paid invitation.
export function updateWonders(dt, { busy = false, glass = false } = {}) {
  if (document.hidden) return;
  for (const part of ['ambient', 'show']) {
    const item = active[part];
    if (item && (item.age += dt) >= item.time) active[part] = null;
  }
  active.smallIn -= dt; active.showIn -= dt; active.glassIn -= dt;
  if (busy || glass || active.show) return;
  if (S.showpieces.beacon && active.showIn <= 0) {
    S.showpieces.beacon = false;
    start(choice(spectacles, S.showpieces.recent, S.seen));
    active.showIn = rand(200, 420);
  } else if (active.glassIn <= 0 && (!S.showpieces.glassAt || Date.now() - S.showpieces.glassAt >= 18 * 60000)) {
    S.showpieces.glassAt = Date.now();
    start('glassMoth');
    active.glassIn = rand(1500, 2600);
    active.showIn = Math.max(active.showIn, 85);
  } else if (active.showIn <= 0) {
    start(choice(spectacles, S.showpieces.recent, S.seen));
    active.showIn = Math.random() < .2 ? rand(460, 640) : rand(190, 420);
  } else if (!active.ambient && active.smallIn <= 0) {
    start(choice(ambient, lightRecent));
    active.smallIn = rand(46, 115);
  }
}

// Soft gradients, ink edges and a few painted highlights tie foreground visits to the diorama.
const ink = '#504654', cream = '#fff0cc', jade = '#70a292', brass = '#c89658', rose = '#ba777d', blue = '#819bb3';
function oval(g, x, y, rx, ry, fill, rotation = 0) {
  g.beginPath(); g.ellipse(x, y, rx, ry, rotation, 0, TAU); g.fillStyle = fill; g.fill();
}
function shape(g, path, fill, edge = ink, width = .055) {
  const p = new Path2D(path);
  g.fillStyle = fill; g.fill(p);
  if (edge) { g.strokeStyle = edge; g.lineWidth = width; g.stroke(p); }
}
function stroke(g, path, color, width) {
  g.strokeStyle = color; g.lineWidth = width; g.stroke(new Path2D(path));
}
function paint(g, a, b, top = -.8, bottom = .9) {
  const wash = g.createLinearGradient(0, top, 0, bottom);
  wash.addColorStop(0, a); wash.addColorStop(1, b);
  return wash;
}
function lamp(g, x, y, size, color, glow = .65) {
  const r = size * 2.7, wash = g.createRadialGradient(x, y, 0, x, y, r);
  wash.addColorStop(0, alpha(color, glow)); wash.addColorStop(1, alpha(color, 0));
  oval(g, x, y, r, r, wash);
  oval(g, x, y, size, size, color);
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
  oval(g, x, .37, .23, .23, ink); oval(g, x, .37, .15, .15, brass);
  g.save(); g.translate(x, .37); g.rotate(t * 5);
  stroke(g, 'M-.14 0H.14 M0 -.14V.14', ink, .045);
  g.restore();
}
function tram(g, t, owl = false) {
  oval(g, 0, .56, 1.63, .15, alpha(ink, .27));
  wheel(g, -.87, t); wheel(g, .91, t);
  shape(g, 'M-1.45 -.34 L-1.19 -.62H.96L1.47 -.22V.34H-1.45Z', paint(g, owl ? rose : '#87a28e', owl ? '#79596e' : '#456c66'));
  shape(g, 'M-1.52 -.54 Q-1.2 -.89 1.02 -.79 L1.33 -.49Z', paint(g, cream, '#ad7a61'));
  for (const x of [-.96, -.43, .10, .63]) {
    if (owl) { lamp(g, x, -.19, .12, cream, .35); oval(g, x, -.19, .045, .07, ink); }
    else shape(g, `M${x - .15} -.45h.31v.44h-.31Z`, paint(g, cream, '#c48f65'), ink, .045);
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
  shape(g, `M-.36 0 Q-.96 ${-.43 + .07 * Math.sin(t * 8)} -.91 .01 L-.93 .32Z`, blue);
  shape(g, 'M-.54 0 Q.05 -.58 .57 -.05 Q.22 .52 -.54 0Z', paint(g, '#aee5d6', '#6c91ac'));
  stroke(g, 'M-.37 .03 Q-.1 -.21 .3 -.09', cream, .042);
  oval(g, .35, -.06, .042, .054, ink);
}

function position(key, u, t, flow, size) {
  const vertical = cam.view === 'top';
  const road = key === 'tram' || key === 'owls';
  const progress = u + Math.sin(u * TAU) * .085;
  const trip = flow.dir === 1 ? progress : 1 - progress;
  if (road) {
    const span = cam.W / cam.k;
    const x = vertical ? lerp(-10, 108, trip) : cam.camX + (trip - .5) * (span + 12);
    const p = Pc(x, roadZ(x) - .38, .1);
    if (!vertical) p[1] = clamp(p[1], 70, cam.H - 30);
    return p;
  }
  const bob = Math.sin(t * .5 + flow.seed) * Math.min(cam.H * .04, 14);
  if (vertical) {
    const side = cam.mirror ? .61 : .39;
    return [cam.W * side + Math.sin(u * TAU) * cam.W * .14, lerp(cam.H + size * 2, -size * 2, trip) + bob];
  }
  const sky = cam.showcase ? .32 : .42;
  const y = Math.max(size * 1.35 + 35, cam.H * sky);
  const loop = key === 'biplane' ? Math.sin(u * TAU * 2) * Math.min(y * .16, 19) : Math.sin(u * Math.PI) * cam.H * .08;
  return [lerp(-size * 2.6, cam.W + size * 2.6, trip), y + bob - loop];
}
function streak(g, flow, t, size) {
  const color = flow.key === 'biplane' ? '#f3bfb6' : flow.key === 'wyrm' ? '#cde7bd' : '#c7ebe6';
  const u = flow.age / flow.time;
  for (let i = 1; i <= 20; i++) {
    const back = u - i * .008;
    if (back < 0) break;
    const [x, y] = position(flow.key, back, t - i * .07, flow, size);
    const v = 1 - i / 21;
    g.fillStyle = alpha(color, .74 * v);
    oval(g, x, y + Math.sin(i * 2 + flow.seed) * i * .55, Math.max(1, size * .13 * v), Math.max(1, size * .085 * v), g.fillStyle);
  }
}
function drawShow(g, flow, hover) {
  const { key, age: t, time, dir } = flow;
  const u = t / time, vertical = cam.view === 'top';
  if (key === 'glassMoth') {
    const entry = smooth(clamp(u / .28)) * smooth(clamp((1 - u) / .2));
    const x = clamp(cam.W * (vertical ? .54 : .74) + (1 - entry) * cam.W * .25, 48, cam.W - 44);
    const y = cam.H - 30 + (1 - entry) * 90;
    const s = clamp(Math.min(cam.W * .24, cam.H * .31), 31, 85) * (.58 + .42 * entry);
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
  const size = clamp(cam.ks * (vertical ? 1.5 : 1.65), vertical ? 17 : 19, Math.min(44, cam.H * .15, cam.W * .14));
  if (['comet', 'biplane', 'wyrm', 'halo', 'skiff'].includes(key)) streak(g, flow, t, size);
  const count = key === 'owls' ? 3 : key === 'fish' ? 6 : 1;
  const stagger = key === 'fish' ? .025 : .068;
  for (let i = count - 1; i >= 0; i--) {
    const f = (u - i * stagger) / (1 - (count - 1) * stagger);
    if (f < 0 || f > 1) continue;
    const [x, y] = position(key, f, t, flow, size);
    g.save();
    g.translate(x, y + (key === 'fish' ? Math.sin(i * 2) * size * .58 : 0));
    if (vertical && (key === 'tram' || key === 'owls')) g.rotate(dir * -Math.PI / 2);
    const sc = key === 'fish' ? size * (1.14 - i * .09) : size;
    g.scale(sc * (vertical && (key === 'tram' || key === 'owls') ? 1 : dir), sc);
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (key === 'skiff') airship(g, t);
    else if (key === 'tram' || key === 'owls') tram(g, t + i, key === 'owls');
    else if (key === 'wyrm') dragon(g, t);
    else if (key === 'halo') angel(g, t);
    else if (key === 'biplane') plane(g, t);
    else if (key === 'fish') { lamp(g, 0, 0, .31, '#bde7e2', .35); fish(g, t + i); }
    else {
      g.rotate(.22);
      shape(g, 'M -1.8 0 Q-1 -.34 .19 -.22 Q .65 0 .18 .2 Q-.92 .32 -1.8 0Z', paint(g, '#bbdce1', '#7184b5'), '');
      lamp(g, .18, 0, .18, '#effff2', .8);
    }
    g.restore();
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
export function drawWonders(ctx, hover) {
  if (active.ambient && !active.show) drawAmbient(ctx, active.ambient);
  if (active.show) drawShow(ctx, active.show, hover);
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
