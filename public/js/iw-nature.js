// Inkwell nature: trees, bushes and rocks redrawn as hand-inked shapes with one hard cel shadow (see inkwell.js).
// Broadleaf trees are scalloped clouds of leaves with leaf-tick marks; pines are stacked, jagged tiers; trunks flare at
// the root and now and then carry a story of their own (a rope swing, a nailed-up bird box, a knot hole).
import { cam } from './cam.js';
import { PAL, pc, mixHex, alpha, shade, tint, mulberry, TAU, theme, H } from './util.js';
import { VALLEY, OVERLOOK } from './artdir.js';
import { sprite } from './art.js';
import { inkCol, LW, stroke, fill, inked, wpoly, wellipse, scallop, marks, rect } from './inkwell.js';

const D = (c, k = 0.34) => shade(c, k);
const L = (c, k = 0.16) => tint(c, k);
function treeBase(type) {
  return {
    oak: PAL.treeOak, pine: PAL.treePine, blossom: PAL.treeBlossom, birch: PAL.treeBirch, autumn: PAL.treeAutumn,
    cypress: mixHex(PAL.treePine, PAL.forest, 0.5), willow: mixHex(PAL.treeBirch, PAL.sage, 0.5),
    ginkgo: mixHex(PAL.mustard, PAL.gold, 0.45), silverBirch: mixHex(PAL.treeBirch, PAL.cream, 0.28),
    plum: mixHex(PAL.treeBlossom, '#fff4f4', 0.38), wisteria: mixHex('#a98fd8', PAL.treeBlossom, 0.12),
    maple: mixHex('#c4553a', PAL.treeAutumn, 0.35), jacaranda: mixHex('#a98fd8', PAL.treeBlossom, 0.3), moonwillow: mixHex('#9ccbe0', PAL.treeBirch, 0.35),
  }[type] || PAL.treeOak;
}
function shadowEllipse(g, w, d = 0.3, a = 0.3) {
  g.fillStyle = alpha(theme.shadeCol, a * 0.55); g.beginPath(); g.ellipse(0.2, 0.02, w * 0.6, d, 0, 0, TAU); g.fill();
  g.fillStyle = alpha(theme.shadeCol, a); g.beginPath(); g.ellipse(0.1, 0, w * 0.34, d * 0.55, 0, 0, TAU); g.fill();
}

export function iwTrunk(type, size, seed) {
  const top = cam.view === 'top';
  const h = (type === 'pine' || type === 'cypress' ? 1.0 : type === 'willow' || type === 'moonwillow' || type === 'wisteria' ? 1.9 : 1.6) * size * (top ? 0.55 : 1);
  return sprite(`iwtrunk:${type}:${size.toFixed(1)}:${seed % 4}`, 1.6 * size, h + 0.3, (g, view, px) => {
    const lw = LW(px), birch = type === 'birch' || type === 'silverBirch';
    shadowEllipse(g, 1.6 * size, 0.32);
    const col = birch ? mixHex(PAL.cream, PAL.stone, 0.25) : PAL.wood2;
    const s = size, p = new Path2D();
    p.moveTo(-0.34 * s, 0.02); p.quadraticCurveTo(-0.16 * s, -0.08, -0.13 * s, -h * 0.35); p.quadraticCurveTo(-0.1 * s, -h * 0.75, -0.11 * s, -h);
    p.lineTo(0.11 * s, -h); p.quadraticCurveTo(0.12 * s, -h * 0.7, 0.14 * s, -h * 0.35); p.quadraticCurveTo(0.18 * s, -0.08, 0.36 * s, 0.02); p.closePath();
    fill(g, p, col);
    g.save(); g.clip(p); g.fillStyle = D(col, 0.36); g.fillRect(0.02 * s, -h - 0.1, 0.5 * s, h + 0.2); g.restore();
    if (birch) { const m = []; for (let i = 1; i < 5; i++) m.push([-0.1 * s, -h * i / 5, 0.02 * s, -h * i / 5 - 0.02]); stroke(g, marks(m), lw * 1.6, inkCol(), 0.8); }
    else stroke(g, marks([[-0.04 * s, -h * 0.15, -0.02 * s, -h * 0.55], [0.06 * s, -h * 0.4, 0.05 * s, -h * 0.8]]), lw * 0.8, inkCol(), 0.5);
    stroke(g, p, lw * 1.15);
    const r = mulberry(seed * 7 + type.length);
    const story = r();
    if (!birch && type !== 'pine' && type !== 'cypress' && !top && size > 0.8) {
      if (story < 0.18) {   // a bird box nailed to the trunk
        const b = rect(-0.12 * s, -h * 0.72, 0.24 * s, 0.26 * s, seed);
        inked(g, b, PAL.coral, lw * 0.9);
        g.fillStyle = inkCol(); g.beginPath(); g.arc(0, -h * 0.72 + 0.12 * s, 0.045 * s, 0, TAU); g.fill();
      } else if (story < 0.3) {   // a knot hole with an owl's eyes peering out
        const k = wellipse(0.0, -h * 0.6, 0.09 * s, 0.12 * s, seed + 1, 0.04, 10);
        inked(g, k, D(col, 0.6), lw * 0.8);
        g.fillStyle = PAL.mustard; g.beginPath(); g.arc(-0.03 * s, -h * 0.61, 0.025 * s, 0, TAU); g.arc(0.03 * s, -h * 0.61, 0.025 * s, 0, TAU); g.fill();
      }
    }
    return { h };
  });
}

// leaf ticks: little open curves scattered over a canopy, darker in its shadow side
function leafTicks(g, rng, cx, cy, rx, ry, n, col, lw, a = 0.55) {
  const m = new Path2D();
  for (let i = 0; i < n; i++) {
    const u = rng() * TAU, d = Math.sqrt(rng()) * 0.85, x = cx + Math.cos(u) * rx * d, y = cy + Math.sin(u) * ry * d, s = 0.09 + rng() * 0.06;
    m.moveTo(x - s, y); m.quadraticCurveTo(x, y + s * 0.9, x + s, y - s * 0.2);
  }
  stroke(g, m, lw, col, a);
}
export function iwCanopy(type, size, seed) {
  const top = cam.view === 'top';
  const base = treeBase(type);
  const wil = type === 'willow' || type === 'moonwillow' || type === 'wisteria';
  const w = (type === 'pine' ? 2.0 : type === 'cypress' ? 1.3 : wil ? 3.2 : 2.6) * size;
  const h = (type === 'pine' ? 3.4 : type === 'cypress' ? 4.2 : wil ? 2.8 : 2.5) * size * (top ? 0.85 : 1);
  return sprite(`iwcanopy:${type}:${size.toFixed(1)}:${seed % 4}`, w + 0.5, h + 0.5, (g, view, px) => {
    const lw = LW(px), rng = mulberry(seed * 13 + type.length);
    const canopyEdge = OVERLOOK ? mixHex(inkCol(), shade(base, 0.22), 0.32) : inkCol();
    if (type === 'pine') {
      // stacked tiers with saw-tooth hems, each tier throwing a dark band on the one below
      for (let i = 0; i < 4; i++) {
        const y = -h * (i / 4.4), tw = w * (1 - i * 0.2) / 2, th = h * 0.44;
        const pts = [[0, y - th]];
        const teeth = 4 + (3 - i);
        pts.push([tw * 0.55, y - th * 0.35]);
        for (let k = 0; k <= teeth; k++) { const u = k / teeth; pts.push([tw - u * tw * 2, y + (k % 2 ? -0.1 : 0.06) * size]); }
        pts.push([-tw * 0.55, y - th * 0.35]);
        const p = wpoly(pts, seed + i * 11, 0.02);
        fill(g, p, i % 2 ? base : L(base, 0.05));
        g.save(); g.clip(p);
        g.fillStyle = D(base, 0.38); g.beginPath(); g.moveTo(0.02, y - th); g.lineTo(tw + 0.2, y + 0.2); g.lineTo(0.15 * tw, y + 0.2); g.closePath(); g.fill();
        g.fillStyle = alpha(D(base, 0.5), 0.6); g.fillRect(-tw, y - 0.12 * size, tw * 2, 0.2 * size);
        g.restore();
        stroke(g, p, lw * (OVERLOOK ? 0.86 : 1.1), canopyEdge);
      }
      if (rng() < 0.35) { g.fillStyle = PAL.coral; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc((rng() - 0.5) * w * 0.5, -h * (0.15 + rng() * 0.5), 0.06 * size, 0, TAU); g.fill(); } }
      return { joinY: -0.14 * size };
    }
    if (type === 'cypress') {
      const p = new Path2D();
      p.moveTo(0, -h); p.bezierCurveTo(w * 0.5, -h * 0.75, w * 0.62, -h * 0.25, w * 0.32, 0); p.lineTo(-w * 0.32, 0); p.bezierCurveTo(-w * 0.62, -h * 0.25, -w * 0.5, -h * 0.75, 0, -h); p.closePath();
      fill(g, p, base);
      g.save(); g.clip(p); g.fillStyle = D(base, 0.38); g.fillRect(w * 0.04, -h, w, h); g.restore();
      leafTicks(g, rng, 0, -h * 0.5, w * 0.38, h * 0.42, 14, inkCol(), lw * 0.7, 0.45);
      stroke(g, p, lw * (OVERLOOK ? 0.95 : 1.15), canopyEdge);
      return { joinY: -0.14 * size };
    }
    if (wil) {
      if (VALLEY) {
        // The hanging ends share one crown. Overlapping curtains of leaves
        // keep the willow airy while lending each sweep some thickness.
        for (const [cx, length, facing] of [[0.21, 0.95, 1], [-0.23, 0.86, -1], [0.02, 1.01, 1]]) {
          const x = w * cx, foot = -h + h * length, width = w * (cx === 0.02 ? 0.24 : 0.21);
          const fronds = new Path2D();
          fronds.moveTo(x - width, -h * 0.64);
          fronds.bezierCurveTo(x - width, -h, x + width * 0.92, -h * 1.03, x + width, -h * 0.66);
          fronds.quadraticCurveTo(x + width * 1.24, foot - h * 0.30, x + width * 0.88, foot - h * 0.12);
          fronds.quadraticCurveTo(x + width * 0.55, foot - h * 0.04, x + width * 0.38, foot - h * 0.14);
          fronds.quadraticCurveTo(x + width * 0.18, foot + h * 0.05, x - width * 0.03, foot - h * 0.02);
          fronds.quadraticCurveTo(x - width * 0.34, foot + h * 0.05, x - width * 0.42, foot - h * 0.19);
          fronds.quadraticCurveTo(x - width * 0.82, foot - h * 0.05, x - width * 0.96, foot - h * 0.21);
          fronds.closePath();
          const green = g.createLinearGradient(x - width, -h, x + width, foot);
          green.addColorStop(0, tint(base, cx > 0 ? 0.07 : 0.19));
          green.addColorStop(1, shade(base, cx > 0 ? 0.37 : 0.23));
          fill(g, fronds, green);
          stroke(g, fronds, lw * 0.93, shade(base, 0.52), 0.76);
          const folds = new Path2D();
          for (const offset of [-0.47, 0.06, 0.48]) {
            const fx = x + width * offset;
            folds.moveTo(fx, -h * (0.62 + 0.09 * (1 - Math.abs(offset))));
            folds.quadraticCurveTo(fx + width * facing * 0.18, -h * 0.48, fx + width * facing * 0.09, foot - h * 0.24);
          }
          stroke(g, folds, lw * 0.68, tint(base, 0.25), 0.6);
        }
        if (type !== 'willow') {
          g.fillStyle = H(type === 'wisteria' ? '#c9b4f0' : '#f2fbff');
          for (let i = 0; i < 8; i++) {
            g.beginPath(); g.ellipse((rng() - 0.5) * w * 0.72, -h * (0.31 + rng() * 0.4), 0.047 * size, 0.083 * size, 0, 0, TAU); g.fill();
          }
        }
        return { joinY: -h * 0.28 };
      }
      const dome = scallop(0, -h * 0.64, w * 0.46, h * 0.32, 9, 0.12, seed);
      fill(g, dome, base);
      g.save(); g.clip(dome); g.fillStyle = D(base, 0.32); g.beginPath(); g.ellipse(w * 0.22, -h * 0.48, w * 0.4, h * 0.26, 0, 0, TAU); g.fill(); g.restore();
      stroke(g, dome, lw * (OVERLOOK ? 0.95 : 1.15), canopyEdge);
      const strands = new Path2D(), lite = new Path2D();
      for (let i = 0; i < 17; i++) {
        const x = -w * 0.46 + (i / 16) * w * 0.92, len = h * (0.42 + 0.25 * Math.sin(i * 1.7) + rng() * 0.12);
        const y0 = -h * 0.55;
        const q = i % 2 ? strands : lite;
        q.moveTo(x, y0); q.quadraticCurveTo(x * 1.1, y0 + len * 0.5, x * 1.04, y0 + len);
      }
      stroke(g, strands, 0.2 * size, D(base, 0.18)); stroke(g, lite, 0.2 * size, L(base, 0.1));
      stroke(g, strands, lw * 0.6, inkCol(), 0.5);
      if (type === 'wisteria') for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#c9b4f0' : '#8f72cf'; g.beginPath(); g.ellipse((rng() - 0.5) * w * 0.85, -h * (0.15 + rng() * 0.35), 0.06 * size, 0.12 * size, 0, 0, TAU); g.fill(); }
      if (type === 'moonwillow') for (let i = 0; i < 9; i++) { g.fillStyle = alpha('#f2fbff', 0.9); g.beginPath(); g.arc((rng() - 0.5) * w * 0.8, -h * (0.2 + rng() * 0.5), 0.05 * size, 0, TAU); g.fill(); }
      return { joinY: -h * 0.28 };
    }
    // broadleaf: a big scalloped crown with a second, smaller lobe, one hard shadow and a lit cap
    const cy = -h * 0.52, rx = w * 0.46, ry = h * 0.44;
    const crown = scallop(0, cy, rx, ry, 10 + (seed % 3), 0.2, seed);
    fill(g, crown, base);
    g.save(); g.clip(crown);
    const sh = scallop(rx * 0.32, cy + ry * 0.38, rx * 0.95, ry * 0.75, 9, 0.2, seed + 3);
    fill(g, sh, D(base, 0.3));
    const cap = scallop(-rx * 0.28, cy - ry * 0.35, rx * 0.5, ry * 0.36, 7, 0.22, seed + 5);
    fill(g, cap, L(base, 0.16));
    leafTicks(g, rng, 0, cy + ry * 0.1, rx * 0.8, ry * 0.7, 18, D(base, 0.55), lw * 0.75, 0.75);
    leafTicks(g, rng, -rx * 0.25, cy - ry * 0.3, rx * 0.45, ry * 0.35, 6, L(base, 0.35), lw * 0.75, 0.8);
    g.restore();
    stroke(g, crown, lw * (OVERLOOK ? 0.96 : 1.2), canopyEdge);
    // fruit, blossom or turning leaves: the tree's own accent
    const acc = type === 'blossom' || type === 'plum' ? PAL.cream : type === 'autumn' || type === 'maple' ? PAL.coral : type === 'ginkgo' ? PAL.cream
      : type === 'jacaranda' ? '#e4d4f8' : type === 'oak' && rng() < 0.55 ? PAL.coral : null;
    if (acc) for (let i = 0; i < 9; i++) {
      const a = rng() * TAU, d = Math.sqrt(rng()) * 0.78;
      g.fillStyle = acc; g.beginPath(); g.arc(Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 0.075 * size, 0, TAU); g.fill();
    }
    return { joinY: cy + ry * 0.42 };
  });
}
export function iwBush(seed, key = 'moss') {
  const col = pc(key);
  return sprite(`iwbush:${seed % 6}:${col}`, 1.9, 1.2, (g, view, px) => {
    const lw = LW(px), rng = mulberry(seed + 5);
    shadowEllipse(g, 1.1, 0.26);
    // a mound of three leafy clumps (back ones first), each with its own hard shade: reads as a bush, not a pad
    const lumps = [[-0.42, -0.34, 0.4, 0.34], [0.44, -0.36, 0.42, 0.36], [0.02, -0.56, 0.5, 0.48]];
    let p = null;
    lumps.forEach(([cx, cy, rx, ry], i) => {
      p = scallop(cx, cy, rx, ry, 7, 0.2, seed + i * 3);
      fill(g, p, i === 2 ? col : D(col, 0.08));
      g.save(); g.clip(p); fill(g, scallop(cx + rx * 0.45, cy + ry * 0.4, rx * 0.95, ry * 0.85, 6, 0.2, seed + i), D(col, 0.3)); g.restore();
      stroke(g, p, lw * 1.1);
    });
    const flat = p;
    leafTicks(g, rng, 0, -0.5, 0.6, 0.32, 6, D(col, 0.55), lw * 0.7, 0.7);
    if (rng() < 0.6) { const c = [PAL.rose, PAL.cream, PAL.mustard][Math.floor(rng() * 3)]; for (let i = 0; i < 5; i++) { g.fillStyle = c; g.beginPath(); g.arc((rng() - 0.5) * 1.1, -0.3 - rng() * 0.6, 0.075, 0, TAU); g.fill(); } }
    void flat;
    return {};
  });
}
export function iwRock(seed, s = 1) {
  return sprite(`iwrock:${seed % 5}:${s}`, 1.7 * s, 1.1 * s, (g, view, px) => {
    const lw = LW(px), rng = mulberry(seed * 3 + 1);
    shadowEllipse(g, 1.0 * s, 0.24);
    const pts = [[-0.8 * s, 0]];
    for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI, r = (0.55 + rng() * 0.22) * s; pts.push([Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.9]); }
    pts.push([0.8 * s, 0]);
    const p = wpoly(pts, seed, 0.02);
    fill(g, p, PAL.stone);
    g.save(); g.clip(p);
    g.fillStyle = D(PAL.stone2, 0.25); g.beginPath(); g.moveTo(0.05 * s, -0.8 * s); g.lineTo(1 * s, -0.4 * s); g.lineTo(1 * s, 0.1); g.lineTo(-0.1 * s, 0.1); g.closePath(); g.fill();
    g.fillStyle = alpha(PAL.moss, 0.85); g.beginPath(); g.ellipse(-0.25 * s, -0.55 * s, 0.38 * s, 0.14 * s, -0.15, 0, TAU); g.fill();
    g.restore();
    stroke(g, marks([[0.05 * s, -0.62 * s, -0.05 * s, -0.25 * s]]), lw * 0.8, inkCol(), 0.6);
    stroke(g, p, lw * 1.15);
    return {};
  });
}
void fill; void rect;
