// The storybook cast of the expedition pane: the three adventurers, the people met on the road, the eight
// guardians, the skirmish foes, and the comic-book effects (impact stars, slashes, comets, cut-in panels).
// Everything is drawn in local space around a foot point and sized by `s` (px per body-height unit).
import { PAL, alpha, mixHex, shade, tint, clamp, lerp, TAU, H as harm } from './util.js';
import { t as tr, addText } from './i18n.js';
import * as A from './art.js';

addText({
  'adv.sfx.slash': 'WHAM!', 'adv.sfx.comet': 'ZAP!', 'adv.sfx.volley': 'TWANG!', 'adv.sfx.boom': 'BOOM!', 'adv.sfx.aid': 'GLOW!',
  'adv.chapter': 'Chapter {n}', 'adv.chapter.boss': 'Chapter {n} · {name}',
  'adv.cutin.aegis': 'Aegis Ward', 'adv.party': 'Party',
}, {
  'adv.sfx.slash': 'ผัวะ!', 'adv.sfx.comet': 'ปึ้ง!', 'adv.sfx.volley': 'วืดด!', 'adv.sfx.boom': 'ตูม!', 'adv.sfx.aid': 'วิ้ง!',
  'adv.chapter': 'บทที่ {n}', 'adv.chapter.boss': 'บทที่ {n} · {name}',
  'adv.cutin.aegis': 'โล่ปกป้อง', 'adv.party': 'คณะ',
}, {});

const F = (g, c) => { g.fillStyle = c; return g; };
const EL = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU); };
const CI = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, TAU); };
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
const edge = (g, col, w = 1) => {
  g.strokeStyle = alpha(shade(col, 0.46), 0.59); g.lineWidth = Math.max(0.65, w * 0.81); g.stroke();
};
function pigment(g, color, x0, y0, x1, y1) {
  const wash = g.createLinearGradient(x0, y0, x1, y1);
  wash.addColorStop(0, tint(color, 0.40));
  wash.addColorStop(0.55, color);
  wash.addColorStop(1, shade(color, 0.34));
  return wash;
}
const star4 = (g, x, y, r, col, a = 1) => {
  g.fillStyle = alpha(col, a); g.beginPath();
  g.moveTo(x, y - r); g.quadraticCurveTo(x + r * 0.12, y - r * 0.12, x + r, y); g.quadraticCurveTo(x + r * 0.12, y + r * 0.12, x, y + r);
  g.quadraticCurveTo(x - r * 0.12, y + r * 0.12, x - r, y); g.quadraticCurveTo(x - r * 0.12, y - r * 0.12, x, y - r); g.fill();
};

// ------------------------------------------------------------------ comic effects
// a spiky inked burst: the universal "that landed" mark
export function impactStar(g, x, y, r, col, u = 0, rot = 0) {
  const n = 8, k = 0.6 + u * 0.7, R = r * k, fade = 1 - u * u;
  g.save(); g.translate(x, y); g.rotate(rot + u * 0.5);
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU, rr = i % 2 ? R * 0.46 : R * (0.92 + ((i * 5) % 3) * 0.12); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  g.closePath();
  g.fillStyle = alpha(col, 0.95 * fade); g.fill();
  g.lineWidth = Math.max(1.2, r * 0.1); g.strokeStyle = alpha('#3b2e45', 0.6 * fade); g.stroke();
  g.fillStyle = alpha('#fffbe8', 0.95 * fade); CI(g, 0, 0, R * 0.3); g.fill();
  g.restore();
}
// radiating speed lines from a point (focus on a character, a hit, a reveal)
export function speedLines(g, cx, cy, r0, r1, n, col, a, seed = 0, t = 0) {
  g.save(); g.fillStyle = alpha(col, a);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * TAU + seed + Math.sin(t * 13 + i * 3.1) * 0.012, w = 0.035 + ((i * 7) % 5) * 0.012;
    g.beginPath(); g.moveTo(cx + Math.cos(ang - w) * r1, cy + Math.sin(ang - w) * r1); g.lineTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0); g.lineTo(cx + Math.cos(ang + w) * r1, cy + Math.sin(ang + w) * r1); g.closePath(); g.fill();
  }
  g.restore();
}
// bold slanted sound-effect lettering with a thick ink outline
export function sfxText(g, text, x, y, size, col, a, rot = -0.12, pop = 1) {
  g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot); g.scale(pop, pop);
  g.font = `900 italic ${size}px "Segoe UI", "Leelawadee UI", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = Math.max(3, size * 0.26); g.strokeStyle = '#3b2e45'; g.strokeText(text, 0, 0);
  g.lineWidth = Math.max(1.5, size * 0.1); g.strokeStyle = '#fffbe8'; g.strokeText(text, 0, 0);
  g.fillStyle = col; g.fillText(text, 0, 0);
  g.restore();
}

// ------------------------------------------------------------------ the adventurers
const HJOB = ['vanguard', 'arcanist', 'ranger'], HH = [1.0, 0.94, 0.84], HRING = ['#e8b95a', '#a98be0', '#6fc4a3'];
const heroCache = new Map();
function heroPerson(i, pDef, out, hat) {
  const key = i + out.c1 + out.accent + hat;
  let p = heroCache.get(key);
  if (!p) {
    if (heroCache.size > 40) heroCache.clear();
    p = { cloth: out.c1, cloth2: out.c2, skin: pDef.skin, hair: pDef.hair, hat, capc: out.accent, plume: 'coral', facing: 1, phase: 0, seed: 11 + i * 13, moving: false, h: HH[i], role: 'hero', job: HJOB[i] };
    heroCache.set(key, p);
  }
  return p;
}
export function drawHero(g, px, py, s, i, pDef, hData, out, st, t) {
  const p = heroPerson(i, pDef, out, hData?.hat || 'plume');
  const view = st.view || (st.back ? 'rear' : 'side');
  const f = st.facing || 1, H = s * 1.2 * HH[i];
  const bounce = st.bounce || 0;
  const isBack = view === 'rear' || view === 'ots';
  p.facing = f; p.moving = !!st.moving; p.phase = t * 11 + i * 1.4; p.glance = st.glance;
  p.emote = st.emote; p.speaking = !!st.talk;
  p.back = view === 'ots' ? 'ots' : (view === 'rear');
  p.sit = !!st.sit;
  p.noShadow = true;

  // Ground contact shadow + subtle hero identity ring pinned to the floor/deck at (px, py)
  if (!st.noGround && view !== 'ots') {
    const air = clamp(1 - bounce / Math.max(1, H * 0.7), 0.45, 1);
    g.save(); g.translate(px, py);
    g.fillStyle = alpha('#3b2e45', 0.2 * air); EL(g, 0, 0, H * 0.4 * air, H * 0.1 * air); g.fill();
    g.fillStyle = alpha('#3b2e45', 0.15 * air); EL(g, 0, 0, H * 0.22 * air, H * 0.055 * air); g.fill();
    g.strokeStyle = alpha(HRING[i], 0.5 * air); g.lineWidth = Math.max(1.2, s * 0.055); EL(g, 0, 0, H * 0.46, H * 0.12); g.stroke();
    g.restore();
  }

  const cast = st.cast || 0, sway = Math.sin(t * 3 + i) * 0.05;
  const drawSword = (hx, hy, ang) => {
    g.save(); g.translate(hx, hy); g.scale(f, 1); g.rotate(ang);
    const L = H * 0.78;
    g.fillStyle = harm('#f4efe4'); poly(g, [[-H * 0.035, 0], [-H * 0.03, -L], [0, -L - H * 0.08], [H * 0.03, -L], [H * 0.035, 0]]); g.fill(); edge(g, '#f4efe4', 1);
    g.fillStyle = alpha('#ffffff', 0.7); g.fillRect(-H * 0.01, -L * 0.95, H * 0.02, L * 0.9);
    g.fillStyle = PAL.gold; g.fillRect(-H * 0.11, -H * 0.02, H * 0.22, H * 0.05); g.fillStyle = PAL.woodDark; g.fillRect(-H * 0.02, H * 0.03, H * 0.04, H * 0.11);
    if (cast) star4(g, 0, -L, H * 0.22 * cast, '#fff6c8', 0.95);
    g.restore();
  };
  const drawStaff = (oxBase, rot = 0) => {
    g.save(); g.translate(oxBase, 0); g.rotate(rot);
    g.strokeStyle = harm('#7b5844'); g.lineWidth = Math.max(1.6, H * 0.06); g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -H * 0.02); g.lineTo(f * H * 0.03, -H * 1.18); g.stroke();
    g.strokeStyle = PAL.gold; g.lineWidth = Math.max(1, H * 0.035); g.beginPath(); g.moveTo(-H * 0.04, -H * 0.5); g.lineTo(H * 0.07, -H * 0.5); g.stroke();
    const oy = -H * 1.22, ox = f * H * 0.03, r = H * (0.12 + (cast ? 0.07 * cast : 0));
    A.drawGlowSignal(g, ox, oy, r * (cast ? 4.5 : 3), PAL.core, cast ? 0.85 : 0.55);
    g.fillStyle = PAL.core; CI(g, ox, oy, r); g.fill(); edge(g, PAL.core, 1);
    g.fillStyle = '#ffffff'; CI(g, ox - r * 0.3, oy - r * 0.3, r * 0.34); g.fill();
    if (cast) for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; star4(g, ox + Math.cos(a) * r * 2, oy + Math.sin(a) * r * 1.6, r * 0.5, '#fff0b0', 0.9 * cast); }
    g.restore();
  };
  const drawQuiver = (qx, qy, qRot) => {
    g.save(); g.translate(qx, qy); g.rotate(qRot);
    g.fillStyle = harm('#8b5e3f'); g.beginPath(); g.roundRect(-H * 0.06, 0, H * 0.12, H * 0.34, H * 0.03); g.fill(); edge(g, '#8b5e3f', 1);
    for (let k = 0; k < 3; k++) { g.fillStyle = [PAL.coral, PAL.cream, PAL.sage][k]; poly(g, [[(k - 1) * H * 0.045, 0], [(k - 1) * H * 0.045 - H * 0.03, -H * 0.12], [(k - 1) * H * 0.045 + H * 0.03, -H * 0.12]]); g.fill(); }
    g.restore();
  };
  const drawBow = (bx, by, rot = 0) => {
    g.save(); g.translate(bx, by); g.scale(f, 1); g.rotate(rot);
    const draw = cast ? 0.5 + 0.5 * cast : 0;
    g.strokeStyle = harm('#8b5e3f'); g.lineWidth = Math.max(1.6, H * 0.06); g.lineCap = 'round'; g.beginPath(); g.arc(-H * 0.12, 0, H * 0.4, -1.15, 1.15); g.stroke();
    g.strokeStyle = alpha('#fffbe8', 0.9); g.lineWidth = Math.max(1, H * 0.02); g.beginPath(); g.moveTo(H * 0.05, -H * 0.36); g.lineTo(-H * 0.1 - draw * H * 0.22, 0); g.lineTo(H * 0.05, H * 0.36); g.stroke();
    if (cast) { g.strokeStyle = PAL.woodDark; g.lineWidth = Math.max(1.2, H * 0.04); g.beginPath(); g.moveTo(-H * 0.1 - draw * H * 0.22, 0); g.lineTo(H * 0.38, 0); g.stroke(); g.fillStyle = PAL.stone; poly(g, [[H * 0.38, -H * 0.05], [H * 0.5, 0], [H * 0.38, H * 0.05]]); g.fill(); }
    g.restore();
  };

  g.save();
  g.translate(px, py - bounce);
  if (st.hurt > 0) { g.translate(-f * st.hurt * H * 0.11, 0); g.rotate(-f * st.hurt * 0.11); }
  if (st.talk) g.translate(0, -Math.abs(Math.sin(t * 7 + i)) * H * 0.014);   // a nod with each phrase

  // In rear/OTS view, far-side hand weapons are drawn BEFORE the body so torso/cape/pack occlude them naturally
  if (isBack) {
    if (i === 0) {
      drawSword(f * H * 0.24, -H * 0.54, 0.22 + sway * 0.5);
      if (st.shielded) {
        A.drawGlow(g, -f * H * 0.28, -H * 0.55, H * 0.5, PAL.gold, 0.35);
        g.fillStyle = PAL.gold; EL(g, -f * H * 0.28, -H * 0.55, H * 0.11, H * 0.25); g.fill(); edge(g, PAL.gold, Math.max(1, H * 0.03));
      }
    } else if (i === 1) {
      drawStaff(f * H * (view === 'ots' ? 0.34 : 0.26), 0.06);
    } else {
      drawBow(f * H * 0.26, -H * 0.55, 0.1);
    }
  }

  A.drawPerson(g, 0, 0, H, p, t);

  // Side-view weapons & equipment (plus Pip's back-slung quiver in rear/OTS view)
  if (!isBack) {
    const hx = f * H * 0.1, hy = -H * 0.48;
    if (i === 0) {
      if (st.sit) {
        drawSword(f * H * 0.26, -H * 0.06, -0.22);
      } else {
        drawSword(hx, hy, cast ? -1.35 + (1 - cast) * 0.9 : (st.combat ? -0.42 : -0.25) + sway);
        if (st.shielded) {
          const pu = 0.85 + 0.15 * Math.sin(t * 5);
          A.drawGlow(g, f * H * 0.38, -H * 0.55, H * 0.7 * pu, PAL.gold, 0.45);
          g.fillStyle = PAL.gold; EL(g, f * H * 0.36, -H * 0.55, H * 0.2, H * 0.28); g.fill(); edge(g, PAL.gold, Math.max(1, H * 0.035));
          g.fillStyle = '#fff6d8'; CI(g, f * H * 0.36, -H * 0.55, H * 0.09); g.fill();
          speedLines(g, f * H * 0.36, -H * 0.55, H * 0.1, H * 0.26, 8, '#fff6d8', 0.7, t, t);
        }
      }
    } else if (i === 1) {
      drawStaff(f * H * (st.sit ? 0.34 : 0.3), st.sit ? 0.1 : 0);
    } else {
      drawQuiver(-f * H * 0.26, -H * 0.78, -0.35 * f);
      if (st.sit) drawBow(f * H * 0.22, -H * 0.22, 0.55);
      else drawBow(f * H * 0.3, -H * 0.55, 0);
    }
  } else if (i === 2) {
    // Pip's quiver strapped diagonally across her back over her travel pack
    drawQuiver(H * 0.08, -H * 0.86, 0.42);
  }

  // Camp firelight warm rim on the fire-facing edge
  if (st.fireLit) {
    g.strokeStyle = alpha(PAL.emberHot, 0.42); g.lineWidth = Math.max(1.2, H * 0.03); g.lineCap = 'round';
    g.beginPath(); g.arc(0, -H * 1.0, H * 0.17, -0.8, 0.7); g.stroke();
    g.beginPath(); g.moveTo(H * 0.2 * f, -H * 0.82); g.quadraticCurveTo(H * 0.26 * f, -H * 0.55, H * 0.22 * f, -H * 0.25); g.stroke();
  }

  // Subtle foreground atmospheric glaze & warm key rim for OTS hero (keeps exact colors, hair, hat, outfit)
  if (view === 'ots') {
    g.fillStyle = alpha(shade(out.c1 || '#6b7090', 0.45), 0.14);
    g.beginPath(); g.ellipse(0, -H * 0.58, H * 0.36, H * 0.62, 0, 0, TAU); g.fill();
    g.strokeStyle = alpha('#fff1cf', 0.52); g.lineWidth = Math.max(1.5, H * 0.025); g.lineCap = 'round';
    g.beginPath(); g.arc(0, -H * 1.0, H * 0.175, -0.95, 0.65); g.stroke();
    g.beginPath(); g.moveTo(H * 0.2 * f, -H * 0.84); g.quadraticCurveTo(H * 0.26 * f, -H * 0.55, H * 0.23 * f, -H * 0.2); g.stroke();
  }

  g.restore();
}

// ------------------------------------------------------------------ the people met on the road
const npcCache = {};
// what the person met on the road is doing right now: set by the stage before drawing
export const npcAct = { talk: false, emote: undefined };
function npcPerson(id, o) {
  const p = (npcCache[id] ||= { cloth: 'sage', cloth2: 'cream', skin: PAL.skin2, hair: '#5a4140', hat: 'none', facing: -1, phase: 0, seed: 5, moving: false, h: 1.05, top: false, role: id, job: id, ...o });
  p.speaking = npcAct.talk; p.emote = npcAct.emote;
  return p;
}
// every figure faces left, toward the party, and gives the odd wave
export function drawNpc(g, evId, nx, gy, s, t, sailing, opts = {}) {
  const bob = Math.sin(t * 2.5) * s * 0.04, wave = Math.max(0, Math.sin(t * 0.9)) * 0.55;
  const wCol = opts.waterCol || '#4d8bad', foam = mixHex(wCol, PAL.cream, 0.72), tilt = sailing ? (opts.tilt || 0) : 0;
  const shadow = (sx, sy, rx, ry) => {
    g.fillStyle = alpha(PAL.ink, 0.19); EL(g, sx, sy, rx, ry); g.fill();
  };
  g.save(); g.translate(nx, gy);
  if (sailing) {
    // subtle submerged hull shadow beneath the waterline
    g.save(); g.rotate(tilt);
    g.fillStyle = alpha(shade(wCol, 0.45), 0.42);
    poly(g, [[-s * 0.72, s * 0.05], [s * 1.18, s * 0.05], [s * 0.95, s * 0.34], [-s * 0.48, s * 0.34]]); g.fill();
    g.restore();
    g.rotate(tilt);
    // clip skiff hull cleanly to local waterline so it sits IN the sea
    g.save();
    g.beginPath(); g.rect(-s * 1.8, -s * 2.4, s * 4.0, s * 2.52); g.clip();
    g.fillStyle = harm('#7e553d');
    poly(g, [[-s * 0.95, -s * 0.14], [s * 1.42, -s * 0.16], [s * 1.08, s * 0.32], [-s * 0.62, s * 0.32]]); g.fill(); edge(g, '#7e553d', 1.2);
    g.fillStyle = harm('#a47654'); g.fillRect(-s * 0.85, -s * 0.14, s * 2.18, s * 0.07);
    g.restore();
  }
  const py = sailing ? -s * 0.08 : 0;
  if (evId === 'fox') {
    // a blossom spirit fox: a fan of nine tails, a glowing mark, petals on the breeze
    if (!sailing) shadow(0, 0, s * 0.52, s * 0.11);
    const fur = harm('#fff3ea'), pink = harm('#e890a4');
    for (let i = 0; i < 9; i++) {
      const a = -0.5 + (i / 8) * 1.7 + Math.sin(t * 1.8 + i) * 0.06, L = s * (0.95 + (i % 2) * 0.12);
      g.save(); g.translate(s * 0.35, py - s * 0.4); g.rotate(a - Math.PI * 0.25);
      g.fillStyle = i % 2 ? harm('#ffe3dc') : fur; g.beginPath(); g.moveTo(0, -s * 0.07); g.quadraticCurveTo(L * 0.7, -s * 0.34, L, -s * 0.05); g.quadraticCurveTo(L * 0.7, s * 0.2, 0, s * 0.07); g.fill(); edge(g, '#e8b8b0', 1);
      g.fillStyle = pink; g.beginPath(); g.moveTo(L * 0.72, -s * 0.18); g.quadraticCurveTo(L, -s * 0.05, L * 0.98, -s * 0.03); g.quadraticCurveTo(L * 0.85, s * 0.1, L * 0.7, s * 0.12); g.fill();
      g.restore();
    }
    const fBob = bob * 0.45;
    g.fillStyle = fur; EL(g, 0, py - s * 0.34 + fBob, s * 0.38, s * 0.3); g.fill(); edge(g, '#d9b8b0', 1);
    g.fillStyle = harm('#ffd9d0'); EL(g, -s * 0.05, py - s * 0.22 + fBob, s * 0.2, s * 0.16); g.fill();
    g.fillStyle = fur; CI(g, -s * 0.3, py - s * 0.66 + fBob, s * 0.25); g.fill(); edge(g, '#d9b8b0', 1);
    g.fillStyle = pink; poly(g, [[-s * 0.46, py - s * 0.78 + fBob], [-s * 0.4, py - s * 1.12 + fBob], [-s * 0.22, py - s * 0.84 + fBob]]); g.fill(); poly(g, [[-s * 0.26, py - s * 0.84 + fBob], [-s * 0.14, py - s * 1.1 + fBob], [-s * 0.06, py - s * 0.74 + fBob]]); g.fill();
    g.fillStyle = '#3b2e45'; EL(g, -s * 0.38, py - s * 0.68 + fBob, s * 0.04, s * 0.03); g.fill(); EL(g, -s * 0.24, py - s * 0.68 + fBob, s * 0.04, s * 0.03); g.fill();
    g.fillStyle = '#3b2e45'; CI(g, -s * 0.5, py - s * 0.6 + fBob, s * 0.025); g.fill();
    star4(g, -s * 0.3, py - s * 0.8 + fBob, s * 0.11, '#ff9fb8', 0.95);   // the forehead mark
    for (let i = 0; i < 4; i++) { const u = ((t * 0.3 + i * 0.27) % 1); g.fillStyle = alpha('#f4bac6', 0.85 * (1 - u)); EL(g, s * (0.1 + i * 0.3) - u * s * 0.4, py - s * (0.5 + u * 0.9), s * 0.07, s * 0.035, u * 4); g.fill(); }
  } else if (evId === 'monolith') {
    if (!sailing) shadow(0, 0, s * 0.56, s * 0.12);
    A.drawGlow(g, 0, py - s * 1.3, s * 2.0, '#90ebe8', 0.42);
    g.fillStyle = pigment(g, harm('#c8c4cf'), -s * 0.24, py - s * 1.93, s * 0.32, py);
    poly(g, [[-s * 0.36, py], [-s * 0.22, py - s * 2.0], [s * 0.22, py - s * 2.0], [s * 0.36, py]]); g.fill();
    g.fillStyle = alpha(PAL.stoneDark, 0.28);
    poly(g, [[s * 0.09, py - s * 1.99], [s * 0.22, py - s * 2.0], [s * 0.36, py], [s * 0.18, py]]); g.fill();
    g.fillStyle = alpha('#fff', 0.35); poly(g, [[-s * 0.3, py - s * 0.05], [-s * 0.18, py - s * 1.95], [-s * 0.08, py - s * 1.95], [-s * 0.14, py - s * 0.05]]); g.fill();
    g.strokeStyle = alpha('#90ebe8', 0.95); g.lineWidth = Math.max(1, s * 0.05);
    for (let i = 0; i < 4; i++) { const y = py - s * (0.5 + i * 0.4); g.beginPath(); g.moveTo(-s * 0.1, y); g.lineTo(s * 0.02, y - s * 0.12); g.lineTo(s * 0.1, y); g.stroke(); }
    g.strokeStyle = PAL.gold; g.lineWidth = Math.max(1.4, s * 0.06);
    g.beginPath(); g.ellipse(0, py - s * 1.3 + bob, s * 0.6, s * 0.16, t * 0.8, 0, TAU); g.stroke();
    g.fillStyle = PAL.gold; CI(g, Math.cos(t * 2) * s * 0.6, py - s * 1.3 + bob + Math.sin(t * 2) * s * 0.16, s * 0.07); g.fill();
  } else if (evId === 'merchant') {
    // a travelling stall: striped awning, hanging lanterns, crates, and a cheerful seller with a big hat
    if (!sailing) shadow(s * 0.92, 0, s * 0.88, s * 0.14);
    g.fillStyle = pigment(g, PAL.wood, s * 0.3, py - s * 0.5, s * 1.56, py);
    g.beginPath(); g.roundRect(s * 0.3, py - s * 0.5, s * 1.25, s * 0.5, s * 0.056); g.fill();
    g.fillStyle = harm('#b98558'); g.fillRect(s * 0.3, py - s * 0.5, s * 1.25, s * 0.08);
    for (const [k, c] of [[0.5, PAL.coral], [0.8, PAL.gold], [1.1, PAL.sage], [1.35, PAL.rose]]) { g.fillStyle = c; CI(g, s * k, py - s * 0.6, s * 0.11); g.fill(); }   // wares
    g.strokeStyle = PAL.woodDark; g.lineWidth = Math.max(1.3, s * 0.05); g.beginPath(); g.moveTo(s * 0.3, py - s * 0.5); g.lineTo(s * 0.3, py - s * 1.75); g.moveTo(s * 1.55, py - s * 0.5); g.lineTo(s * 1.55, py - s * 1.75); g.stroke();
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? PAL.cream : PAL.coral; const x0 = s * (0.2 + i * 0.28), x1 = s * (0.48 + i * 0.28); poly(g, [[x0, py - s * 1.82], [x1, py - s * 1.82], [x1, py - s * 1.55], [(x0 + x1) / 2, py - s * 1.43], [x0, py - s * 1.55]]); g.fill(); }
    for (const k of [0.6, 1.4]) { const sw = Math.sin(t * 2 + k) * s * 0.04; g.strokeStyle = PAL.ink; g.lineWidth = 1; g.beginPath(); g.moveTo(s * k, py - s * 1.43); g.lineTo(s * k + sw, py - s * 1.25); g.stroke(); A.drawGlow(g, s * k + sw, py - s * 1.17, s * 0.4, PAL.emberHot, 0.55); g.fillStyle = PAL.emberHot; g.beginPath(); g.roundRect(s * k + sw - s * 0.06, py - s * 1.25, s * 0.12, s * 0.16, s * 0.03); g.fill(); }
    const p = npcPerson('merchant', { cloth: 'sage', hat: 'straw', h: 1.05, seed: 6 }); p.greeting = wave; p.noShadow = !!sailing;
    A.drawPerson(g, 0, py, s, p, t);
  } else if (evId === 'pirate') {
    const p = npcPerson('pirate', { cloth: 'coral', cloth2: 'cream', hat: 'tricorn', hair: '#2e2630', tool: 'sword', seed: 9, h: 1.08, skin: PAL.skin3 }); p.greeting = wave * 0.6; p.noShadow = !!sailing;
    A.drawPerson(g, 0, py, s, p, t);
    g.fillStyle = '#2e2630'; CI(g, -s * 0.02, py - s * 1.1, s * 0.055); g.fill();   // an eyepatch
    const hop = Math.abs(Math.sin(t * 2.2)) * s * 0.04;   // a parrot on the shoulder
    g.fillStyle = PAL.coral; EL(g, s * 0.2, py - s * 0.9 - hop, s * 0.08, s * 0.12); g.fill(); g.fillStyle = PAL.teal; EL(g, s * 0.24, py - s * 0.78 - hop, s * 0.04, s * 0.1, 0.4); g.fill(); g.fillStyle = PAL.gold; poly(g, [[s * 0.12, py - s * 0.94 - hop], [s * 0.04, py - s * 0.9 - hop], [s * 0.12, py - s * 0.88 - hop]]); g.fill();
    if (sailing) { g.fillStyle = PAL.coral; poly(g, [[s * 0.75, -s * 0.14], [s * 0.75, -s * 1.55], [s * 1.3, -s * 0.92]]); g.fill(); g.strokeStyle = PAL.woodDark; g.lineWidth = 1.5; g.beginPath(); g.moveTo(s * 0.75, -s * 0.14); g.lineTo(s * 0.75, -s * 1.6); g.stroke(); }
  } else if (evId === 'oasis') {
    // a caravan trader and a patient camel with a laden hump
    const cx = s * 1.65;
    if (!sailing) shadow(cx, 0, s * 0.72, s * 0.13);
    drawCamel(g, cx, py - bob * 0.25, s);
    const p = npcPerson('caravan', { cloth: '#d98f54', cloth2: '#f6ebd2', hat: 'turban', capc: 'cream', hair: '#3e3040', seed: 14, skin: PAL.skin3, h: 1.04, tool: 'cane' }); p.greeting = wave; p.noShadow = !!sailing;
    A.drawPerson(g, 0, py, s, p, t);
  } else if (evId === 'rail') {
    // a lantern-rail miner with a cart of glowing crystals
    if (!sailing) shadow(s * 0.95, 0, s * 0.78, s * 0.12);
    g.strokeStyle = harm('#6a5d7a'); g.lineWidth = Math.max(1.5, s * 0.07); g.beginPath(); g.moveTo(-s * 0.5, py - s * 0.02); g.lineTo(s * 2.0, py - s * 0.02); g.stroke();
    g.fillStyle = pigment(g, PAL.wood2, s * 0.4, py - s * 0.64, s * 1.55, py); poly(g, [[s * 0.4, py - s * 0.62], [s * 1.5, py - s * 0.62], [s * 1.35, py - s * 0.12], [s * 0.55, py - s * 0.12]]); g.fill(); edge(g, '#8a6f5e', 1.2);
    g.fillStyle = PAL.stoneDark; CI(g, s * 0.7, py - s * 0.08, s * 0.1); g.fill(); CI(g, s * 1.25, py - s * 0.08, s * 0.1); g.fill();
    for (const [x, y, c] of [[0.6, 0.8, '#9be7e5'], [0.95, 0.95, '#d6a8f0'], [1.25, 0.78, '#9be7e5'], [0.8, 0.72, '#f3ca7a']]) { g.fillStyle = harm(c); poly(g, [[s * x, py - s * (y - 0.28)], [s * (x + 0.14), py - s * (y - 0.08)], [s * x, py - s * (y + 0.1)], [s * (x - 0.14), py - s * (y - 0.08)]]); g.fill(); edge(g, c, 1); }
    A.drawGlow(g, s * 0.95, py - s * 0.95, s * 0.85, '#9be7e5', 0.3 + 0.1 * Math.sin(t * 2));
    const p = npcPerson('miner', { cloth: '#8b6b52', cloth2: '#e9dcc6', hat: 'minerHelm', hair: '#3e3040', tool: 'pick', seed: 17, h: 1.0 }); p.greeting = wave; p.noShadow = !!sailing;
    A.drawPerson(g, 0, py, s, p, t);
  } else if (evId === 'observatory') {
    // an astronomer beside a brass telescope aimed at the sky
    if (!sailing) shadow(s * 0.9, 0, s * 0.45, s * 0.1);
    g.strokeStyle = PAL.woodDark; g.lineWidth = Math.max(1.4, s * 0.06); g.beginPath(); g.moveTo(s * 0.9, py - s * 0.85); g.lineTo(s * 0.55, py); g.moveTo(s * 0.9, py - s * 0.85); g.lineTo(s * 1.25, py); g.moveTo(s * 0.9, py - s * 0.85); g.lineTo(s * 0.9, py); g.stroke();
    g.save(); g.translate(s * 0.9, py - s * 0.9); g.rotate(-0.95); g.fillStyle = harm('#c9a55e'); g.fillRect(-s * 0.1, -s * 0.9, s * 0.2, s * 0.95); g.fillStyle = harm('#a9854a'); g.fillRect(-s * 0.12, -s * 0.95, s * 0.24, s * 0.12); g.fillRect(-s * 0.1, -s * 0.4, s * 0.2, s * 0.06); edge(g, '#c9a55e', 1); g.restore();
    star4(g, s * 1.45, py - s * 1.9, s * 0.14 + Math.sin(t * 3) * s * 0.03, '#fff0b0', 0.95);
    const p = npcPerson('astronomer', { cloth: '#6a5a92', cloth2: '#e9dcc6', hat: 'wizard', hair: '#e8e2da', seed: 21, h: 1.0 }); p.greeting = wave; p.noShadow = !!sailing;
    A.drawPerson(g, 0, py, s, p, t);
  } else if (evId === 'shrine') {
    // a masked shrine keeper with a lantern, a little torii gate behind
    if (!sailing) { shadow(s * 0.82, 0, s * 0.22, s * 0.07); shadow(s * 1.67, 0, s * 0.22, s * 0.07); }
    g.fillStyle = PAL.roofRed; g.fillRect(s * 0.75, py - s * 1.7, s * 0.14, s * 1.7); g.fillRect(s * 1.6, py - s * 1.7, s * 0.14, s * 1.7);
    g.fillRect(s * 0.6, py - s * 1.7, s * 1.28, s * 0.14); g.fillStyle = PAL.woodDark; g.fillRect(s * 0.72, py - s * 1.45, s * 1.04, s * 0.09);
    A.drawGlow(g, s * 1.17, py - s * 0.95, s * 0.95, PAL.emberHot, 0.28 + 0.08 * Math.sin(t * 2));
    const p = npcPerson('shrinekeeper', { cloth: '#6a5678', cloth2: '#f4e3c3', hat: 'mask', hair: '#2e2630', tool: 'lantern', seed: 25, h: 1.05 }); p.greeting = wave * 0.5; p.noShadow = !!sailing;
    A.drawPerson(g, 0, py, s, p, t);
    A.drawGlow(g, s * 0.27, py - s * 0.45, s * 0.7, PAL.emberHot, 0.38);
  } else {   // a generic friendly traveller
    const p = npcPerson('traveller', { cloth: 'sage', hat: 'hood', seed: 3 }); p.greeting = wave; p.noShadow = !!sailing;
    A.drawPerson(g, 0, py, s, p, t);
  }
  if (sailing) {
    // Waterline ripples & soft foam collar around the skiff
    g.strokeStyle = alpha(foam, 0.65); g.lineWidth = Math.max(1.2, s * 0.045); g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-s * 0.95, s * 0.12);
    g.quadraticCurveTo(s * 0.22, s * 0.2 + Math.sin(t * 2.6) * s * 0.025, s * 1.38, s * 0.12);
    g.stroke();
    g.strokeStyle = alpha(foam, 0.34); g.lineWidth = 1;
    g.beginPath(); g.ellipse(s * 0.22, s * 0.18, s * 1.25 + Math.sin(t * 2) * s * 0.08, s * 0.09, 0, 0.1, Math.PI - 0.1); g.stroke();
  }
  g.restore();
}

// a guardian must never melt into its own realm: if its coat sits too close to the scenery in value, push it lighter or darker
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
export function contrastWith(col, bgs) {
  if (typeof col !== 'string' || col[0] !== '#' || col.length !== 7) return col;
  const lc = lum(col);
  let worst = 1, avg = 0, n = 0;
  for (const b of bgs) { if (typeof b !== 'string' || b[0] !== '#' || b.length !== 7) continue; const d = Math.abs(lum(b) - lc); worst = Math.min(worst, d); avg += lum(b); n++; }
  if (!n || worst > 0.17) return col;
  return avg / n > lc ? mixHex(col, '#2d2438', 0.34) : mixHex(col, '#fff6e6', 0.38);
}

// ------------------------------------------------------------------ the eight guardians
// local space: origin near the body's centre, +x away from the party (the guardian faces left), bs = size
// how far each guardian reaches from its origin, in units of its size: [left, right, top, bottom] (measured from the drawn pixels, the
// "rearing" telegraph pose included). The director frames the fight with these, so a guardian is never cropped by the pane.
export const BOSS_EXT = { leviathan: [-0.98, 0.99, -1.09, 0.57], default: [-0.9, 1.0, -1.2, 0.86] };
export const bossExt = (kind) => BOSS_EXT[kind] || BOSS_EXT.default;
export function drawBossModel(g, kind, bs, col, glow, t, o) {
  const body = o.flash ? PAL.cream : harm(col, 0.20), dark = shade(body, 0.32), lite = tint(body, 0.3);
  glow = harm(glow);
  const tele = o.tele, lean = tele ? Math.sin(t * 28) * bs * 0.014 : 0;
  const def = !!o.defeated;
  g.save(); g.translate(lean, 0);
  if (kind === 'leviathan') {
    const wCol = o.waterCol || '#4d8bad';
    const wy = o.waterY ?? bs * 0.42;
    const foam = mixHex(wCol, PAL.cream, 0.72);
    const subCol = mixHex(wCol, shade(col, 0.48), 0.52);
    const surge = tele ? -bs * 0.14 : o.flash ? bs * 0.05 : def ? bs * 0.22 : Math.sin(t * 1.9) * bs * 0.035;
    const rear = tele ? -0.14 : o.flash ? 0.12 : def ? 0.18 : 0;

    // Underwater silhouette pass (drawn beneath surface waves)
    if (o.pass === 'under') {
      g.save();
      g.beginPath(); g.rect(-bs * 1.6, wy - bs * 0.05, bs * 3.2, bs * 1.6); g.clip();
      g.fillStyle = alpha(subCol, 0.52);
      g.beginPath();
      g.moveTo(-bs * 0.35, wy - bs * 0.02);
      g.bezierCurveTo(-bs * 0.55, wy + bs * 0.36, -bs * 0.05, wy + bs * 0.52, bs * 0.18, wy + bs * 0.22);
      g.bezierCurveTo(bs * 0.42, wy + bs * 0.58, bs * 0.85, wy + bs * 0.42, bs * 0.78, wy + bs * 0.05);
      g.lineTo(bs * 0.92, wy + bs * 0.15);
      g.quadraticCurveTo(bs * 0.55, wy + bs * 0.75, bs * 0.05, wy + bs * 0.64);
      g.quadraticCurveTo(-bs * 0.48, wy + bs * 0.72, -bs * 0.46, wy - bs * 0.02);
      g.closePath(); g.fill();
      g.restore();
      g.restore();
      return;
    }

    // Above-water emerging pass: clipped cleanly at the undulating local waterline
    g.save();
    g.beginPath();
    g.moveTo(-bs * 1.6, -bs * 1.8);
    g.lineTo(bs * 1.6, -bs * 1.8);
    g.lineTo(bs * 1.6, wy + bs * 0.05);
    for (let ix = bs * 1.6; ix >= -bs * 1.6; ix -= bs * 0.25) {
      g.lineTo(ix, wy + Math.sin(ix * 0.06 + t * 2.4) * bs * 0.025);
    }
    g.closePath();
    g.clip();

    // Two arched coils rising out of the water behind the neck
    const coils = [
      { cx: bs * 0.58, cy: wy + bs * 0.06 + surge * 0.6, r: bs * 0.27, c: dark, fin: bs * 0.22 },
      { cx: bs * 0.16, cy: wy - bs * 0.02 + surge * 0.8, r: bs * 0.31, c: body, fin: bs * 0.28 },
    ];
    for (const c of coils) {
      const sway = Math.sin(t * 2.2 + c.cx) * bs * 0.025;
      g.fillStyle = glow;
      poly(g, [[c.cx - bs * 0.08 + sway, c.cy - c.r * 0.85], [c.cx + sway, c.cy - c.r - c.fin], [c.cx + bs * 0.12 + sway, c.cy - c.r * 0.8]]);
      g.fill();
      const cg = g.createRadialGradient(c.cx - c.r * 0.35 + sway, c.cy - c.r * 0.35, c.r * 0.1, c.cx + sway, c.cy, c.r * 1.1);
      cg.addColorStop(0, lite); cg.addColorStop(0.55, c.c); cg.addColorStop(1, dark);
      g.fillStyle = cg; CI(g, c.cx + sway, c.cy, c.r); g.fill(); edge(g, body, 1.4);
      g.fillStyle = alpha(lite, 0.42);
      EL(g, c.cx - c.r * 0.22 + sway, c.cy - c.r * 0.38, c.r * 0.24, c.r * 0.12, -0.3); g.fill();
    }

    // Sinuous neck and head rising out of the sea
    g.save();
    g.translate(-bs * 0.16, wy + bs * 0.08);
    g.rotate(rear);
    g.translate(bs * 0.16, -(wy + bs * 0.08));
    const nx0 = -bs * 0.16, ny0 = wy + bs * 0.14;
    const hx = -bs * 0.52, hy = wy - bs * 0.88 + surge;
    g.strokeStyle = dark; g.lineCap = 'round'; g.lineWidth = bs * 0.36;
    g.beginPath(); g.moveTo(nx0, ny0); g.bezierCurveTo(-bs * 0.56, wy - bs * 0.12, -bs * 0.64, wy - bs * 0.68 + surge, hx + bs * 0.08, hy + bs * 0.08); g.stroke();
    g.strokeStyle = body; g.lineWidth = bs * 0.31;
    g.beginPath(); g.moveTo(nx0, ny0); g.bezierCurveTo(-bs * 0.54, wy - bs * 0.14, -bs * 0.62, wy - bs * 0.68 + surge, hx + bs * 0.08, hy + bs * 0.08); g.stroke();
    // Pale belly ridge along the front of the neck
    g.strokeStyle = alpha(lite, 0.72); g.lineWidth = bs * 0.09;
    g.beginPath(); g.moveTo(nx0 - bs * 0.1, ny0 - bs * 0.04); g.bezierCurveTo(-bs * 0.64, wy - bs * 0.18, -bs * 0.72, wy - bs * 0.62 + surge, hx - bs * 0.02, hy + bs * 0.14); g.stroke();

    // Swept dorsal crest & head
    g.fillStyle = glow;
    poly(g, [[hx + bs * 0.05, hy - bs * 0.15], [hx + bs * 0.24, hy - bs * 0.52], [hx + bs * 0.18, hy - bs * 0.06]]); g.fill();
    poly(g, [[hx + bs * 0.14, hy + bs * 0.05], [hx + bs * 0.34, hy - bs * 0.22], [hx + bs * 0.22, hy + bs * 0.2]]); g.fill();
    const hg = g.createRadialGradient(hx - bs * 0.1, hy - bs * 0.08, bs * 0.04, hx, hy, bs * 0.35);
    hg.addColorStop(0, lite); hg.addColorStop(0.6, body); hg.addColorStop(1, dark);
    F(g, hg); EL(g, hx, hy, bs * 0.3, bs * 0.2, -0.22); g.fill(); edge(g, body, 1.5);
    // Jaw (opens wider during telegraph)
    const jaw = tele ? 0.1 : 0.02;
    g.fillStyle = dark; poly(g, [[hx - bs * 0.22, hy + bs * 0.08], [hx + bs * 0.02, hy + bs * 0.12], [hx - bs * 0.16, hy + bs * (0.2 + jaw)]]); g.fill();
    g.fillStyle = harm('#fff6e8');
    for (let i = 0; i < 3; i++) poly(g, [[hx - bs * (0.2 - i * 0.055), hy + bs * 0.09], [hx - bs * (0.18 - i * 0.055), hy + bs * 0.16], [hx - bs * (0.16 - i * 0.055), hy + bs * 0.09]]), g.fill();
    if (def) {
      g.strokeStyle = '#3b2e45'; g.lineWidth = Math.max(1.4, bs * 0.03);
      g.beginPath(); g.arc(hx - bs * 0.08, hy - bs * 0.03, bs * 0.05, 0.2, Math.PI - 0.2); g.stroke();
    } else {
      g.fillStyle = tele ? '#ff9d7e' : '#fff6c8'; CI(g, hx - bs * 0.09, hy - bs * 0.05, bs * 0.052); g.fill();
      g.fillStyle = '#3b2e45'; CI(g, hx - bs * 0.1, hy - bs * 0.05, bs * 0.022); g.fill();
    }
    g.restore();
    g.restore();

    // Waterline interaction: displaced meniscus collars, concentric ripples, soft foam arcs, and spray droplets
    const pts = [
      { px: -bs * 0.16, rx: bs * 0.34, amp: tele ? 1.45 : o.flash ? 1.3 : 1 },
      { px: bs * 0.16, rx: bs * 0.36, amp: tele ? 1.25 : 0.9 },
      { px: bs * 0.58, rx: bs * 0.3, amp: tele ? 1.15 : 0.8 },
    ];
    for (const pt of pts) {
      const py = wy + Math.sin(pt.px * 0.06 + t * 2.4) * bs * 0.025;
      // Displaced dark water trough & sunlit meniscus
      g.fillStyle = alpha(shade(wCol, 0.32), 0.38);
      EL(g, pt.px, py + bs * 0.03, pt.rx * 1.12, bs * 0.085); g.fill();
      // Concentric expanding ripples
      for (let r = 0; r < 2; r++) {
        const ru = (t * 0.75 + r * 0.5 + pt.px * 0.01) % 1;
        g.strokeStyle = alpha(tint(wCol, 0.45), 0.52 * (1 - ru));
        g.lineWidth = Math.max(1, bs * 0.025);
        g.beginPath();
        g.ellipse(pt.px, py + bs * 0.04, pt.rx * (0.95 + ru * 0.75), bs * (0.06 + ru * 0.07), 0, 0.05, Math.PI - 0.05);
        g.stroke();
      }
      // Soft broken foam crescents hugging the emergence point (never an opaque white shape)
      g.strokeStyle = alpha(foam, 0.62 * Math.min(1.2, pt.amp));
      g.lineWidth = Math.max(1.5, bs * 0.045); g.lineCap = 'round';
      g.beginPath(); g.ellipse(pt.px, py + bs * 0.01, pt.rx * 0.92, bs * 0.065, 0, 0.15, Math.PI - 0.15); g.stroke();
      g.fillStyle = alpha(foam, 0.42);
      for (let k = -2; k <= 2; k++) {
        EL(g, pt.px + k * pt.rx * 0.34, py + bs * 0.02 + Math.sin(t * 4 + k) * bs * 0.015, bs * 0.06, bs * 0.024); g.fill();
      }
    }
    // Lively splash droplets arcing from the water around the neck & coils
    const drops = tele || o.flash ? 9 : def ? 3 : 6;
    for (let i = 0; i < drops; i++) {
      const u = (t * (tele ? 1.15 : 0.72) + i / drops) % 1;
      const ox = -bs * 0.45 + (i % 4) * bs * 0.34;
      const vx = ((i % 2 ? 1 : -1) * 0.18 + (i - drops / 2) * 0.03) * bs;
      const arcY = wy - Math.sin(u * Math.PI) * bs * (tele ? 0.45 : 0.28);
      g.fillStyle = alpha(foam, 0.72 * (1 - u * u));
      CI(g, ox + vx * u, arcY, Math.max(1, bs * 0.034 * (1 - u * 0.5))); g.fill();
    }
  } else if (kind === 'stag') {
    const breath = Math.sin(t * 2.1) * bs * 0.015;
    const crouch = tele ? bs * 0.05 : def ? bs * 0.12 : 0;
    // a red deer's build: slender legs with knees in front and hocks behind, small dark hooves, a deep chest; far legs in shade
    const vol = (c, x, y, rx, ry) => { const gr = g.createRadialGradient(x + rx * 0.2, y - ry * 0.6, Math.min(rx, ry) * 0.1, x, y, Math.max(rx, ry) * 1.25); gr.addColorStop(0, tint(c, 0.28)); gr.addColorStop(0.55, c); gr.addColorStop(1, shade(c, 0.24)); return gr; };
    const deerLeg = (x, hind, col) => {
      const top = bs * 0.2 + crouch, w = bs * (hind ? 0.07 : 0.055), kx = x + (hind ? bs * 0.09 : -bs * 0.02), ky = bs * (hind ? 0.5 : 0.48);
      F(g, col); g.beginPath(); g.moveTo(x - w, top); g.lineTo(x + w, top); g.quadraticCurveTo(kx + w * 0.6, ky, x + w * 0.35, bs * 0.74); g.lineTo(x - w * 0.35, bs * 0.74); g.quadraticCurveTo(kx - w * 0.6, ky, x - w, top); g.fill();
      F(g, harm('#4a3a3a')); EL(g, x + bs * 0.01, bs * 0.755, w * 0.5, bs * 0.025); g.fill();
    };
    deerLeg(-bs * 0.2, false, shade(body, 0.22)); deerLeg(bs * 0.42, true, shade(body, 0.22));
    g.save(); g.translate(0, breath + crouch);
    F(g, vol(body, bs * 0.05, bs * 0.06, bs * 0.56, bs * 0.32)); g.beginPath(); EL(g, bs * 0.05, bs * 0.06, bs * 0.56, bs * 0.32); g.fill(); edge(g, body, 1.5);
    g.restore();
    deerLeg(-bs * 0.34, false, body); deerLeg(bs * 0.28, true, body);
    g.save(); g.translate(0, breath + crouch);
    F(g, vol(body, bs * 0.32, bs * 0.08, bs * 0.2, bs * 0.2)); EL(g, bs * 0.34, bs * 0.08, bs * 0.2, bs * 0.22, -0.2); g.fill();   // haunch over the near hind leg
    F(g, lite); EL(g, bs * 0.0, bs * 0.18, bs * 0.4, bs * 0.14); g.fill();
    g.fillStyle = alpha(glow, 0.8); for (const [x, y] of [[0.2, -0.05], [0.0, 0.0], [0.34, 0.1]]) { CI(g, bs * x, bs * y, bs * 0.035); g.fill(); }   // glowing dapples
    g.strokeStyle = body; g.lineWidth = bs * 0.2; g.beginPath(); g.moveTo(-bs * 0.3, -bs * 0.05); g.quadraticCurveTo(-bs * 0.42, -bs * 0.3, -bs * 0.42, -bs * 0.46 + (def ? bs * 0.15 : 0)); g.stroke();
    F(g, body); EL(g, -bs * 0.48, -bs * 0.52 + (def ? bs * 0.15 : 0), bs * 0.2, bs * 0.15, def ? -0.1 : -0.35); g.fill(); edge(g, body, 1.2);
    F(g, dark); poly(g, [[-bs * 0.3, -bs * 0.6], [-bs * 0.22, -bs * 0.78], [-bs * 0.2, -bs * 0.58]]); g.fill();
    if (def) { g.strokeStyle = '#3b2e45'; g.lineWidth = 1.5; g.beginPath(); g.arc(-bs * 0.5, -bs * 0.4, bs * 0.04, 0.2, Math.PI - 0.2); g.stroke(); }
    else { g.fillStyle = '#3b2e45'; CI(g, -bs * 0.5, -bs * 0.55, bs * 0.03); g.fill(); CI(g, -bs * 0.65, -bs * 0.47, bs * 0.03); g.fill(); }
    // antlers branch into blossoms
    g.strokeStyle = harm('#6f4e3d'); g.lineWidth = Math.max(1.6, bs * 0.045);
    const ant = (x0, dir) => { g.beginPath(); g.moveTo(x0, -bs * 0.62); g.lineTo(x0 + dir * bs * 0.18, -bs * 0.98); g.moveTo(x0 + dir * bs * 0.06, -bs * 0.76); g.lineTo(x0 + dir * bs * 0.28, -bs * 0.82); g.moveTo(x0 + dir * bs * 0.12, -bs * 0.88); g.lineTo(x0 - dir * bs * 0.04, -bs * 1.08); g.moveTo(x0 + dir * bs * 0.18, -bs * 0.98); g.lineTo(x0 + dir * bs * 0.34, -bs * 1.1); g.stroke(); return [[x0 + dir * bs * 0.28, -bs * 0.82], [x0 - dir * bs * 0.04, -bs * 1.08], [x0 + dir * bs * 0.34, -bs * 1.1], [x0 + dir * bs * 0.18, -bs * 0.98]]; };
    for (const [x, y] of [...ant(-bs * 0.46, -1), ...ant(-bs * 0.34, 1)]) { A.drawGlow(g, x, y, bs * 0.2, glow, 0.35); g.fillStyle = glow; for (let k = 0; k < 5; k++) { EL(g, x + Math.cos(k * 1.256) * bs * 0.05, y + Math.sin(k * 1.256) * bs * 0.05, bs * 0.04, bs * 0.025, k * 1.256); g.fill(); } g.fillStyle = '#fff6d8'; CI(g, x, y, bs * 0.02); g.fill(); }
    g.restore();
    for (let i = 0; i < 5; i++) { const u = (t * 0.35 + i * 0.21) % 1; g.fillStyle = alpha(glow, 0.8 * (1 - u)); EL(g, -bs * 0.2 + i * bs * 0.25 + Math.sin(u * 6 + i) * bs * 0.06, -bs * 0.9 + u * bs * 1.6, bs * 0.045, bs * 0.025, u * 5); g.fill(); }
  } else if (kind === 'sphinx') {
    // a recumbent lion (the Giza pose): haunches tucked, forelegs stretched out in front, tail curled along the ground;
    // a human face framed by a striped nemes headcloth whose lappets fall over the chest; wings folded along the back
    const breath = Math.sin(t * 1.8) * bs * 0.012, b = (v) => v * bs;
    const vol = (c, x, y, rx, ry) => { const gr = g.createRadialGradient(x + rx * 0.2, y - ry * 0.6, Math.min(rx, ry) * 0.1, x, y, Math.max(rx, ry) * 1.25); gr.addColorStop(0, tint(c, 0.28)); gr.addColorStop(0.55, c); gr.addColorStop(1, shade(c, 0.24)); return gr; };
    const farC = shade(body, 0.16);
    // tail, then the far foreleg and haunch (in shade)
    g.strokeStyle = shade(body, 0.08); g.lineWidth = b(0.07); g.lineCap = 'round';
    g.beginPath(); g.moveTo(b(0.82), b(0.62)); g.quadraticCurveTo(b(0.98), b(0.76), b(0.7), b(0.76)); g.quadraticCurveTo(b(0.52), b(0.76), b(0.5), b(0.68)); g.stroke();
    F(g, dark); EL(g, b(0.49), b(0.66), b(0.05), b(0.04)); g.fill();
    F(g, farC); g.beginPath(); g.roundRect(b(-0.78), b(0.6), b(0.5), b(0.15), b(0.07)); g.fill();
    // the lying body: chest high at the front, a long back sloping to round haunches, belly on the ground
    F(g, vol(body, b(0.15), b(0.35), b(0.65), b(0.45)));
    g.beginPath(); g.moveTo(b(-0.36), b(0.78)); g.quadraticCurveTo(b(-0.46), b(0.36), b(-0.34), b(0.06) + breath);
    g.quadraticCurveTo(b(-0.18), b(-0.08) + breath, b(0.05), b(0.04) + breath); g.quadraticCurveTo(b(0.45), b(0.18), b(0.66), b(0.24));
    g.quadraticCurveTo(b(0.92), b(0.34), b(0.88), b(0.62)); g.quadraticCurveTo(b(0.86), b(0.78), b(0.7), b(0.78)); g.closePath(); g.fill(); edge(g, body, b(0.012));
    // near haunch and tucked hind paw
    F(g, vol(body, b(0.55), b(0.5), b(0.27), b(0.25))); EL(g, b(0.56), b(0.52), b(0.26), b(0.24), -0.2); g.fill();
    F(g, lite); EL(g, b(0.33), b(0.74), b(0.13), b(0.05)); g.fill();
    // the folded wing lies along the back: three rows of feathers, darker toward the tips
    g.save(); g.translate(b(-0.06), b(0.04) + breath); g.rotate(-0.22);
    for (let r = 0; r < 3; r++) {
      F(g, mixHex(tint(body, 0.18), shade(body, 0.2), r / 2.5));
      g.beginPath(); g.moveTo(0, b(0.02 * r));
      for (let i = 0; i <= 5; i++) { const x = b(0.12 + i * 0.13 - r * 0.02), y = b(-0.05 - r * 0.05 - i * 0.035); g.quadraticCurveTo(x - b(0.06), y + b(0.07), x, y); }
      g.lineTo(b(0.66 + r * 0.03), b(0.08)); g.quadraticCurveTo(b(0.3), b(0.12), 0, b(0.02 * r)); g.fill();
    }
    g.restore();
    // the near foreleg, stretched out, with a broad paw
    F(g, vol(body, b(-0.5), b(0.64), b(0.32), b(0.1))); g.beginPath(); g.roundRect(b(-0.84), b(0.58), b(0.56), b(0.18), b(0.09)); g.fill(); edge(g, body, b(0.01));
    F(g, lite); EL(g, b(-0.78), b(0.71), b(0.1), b(0.06)); g.fill();
    g.strokeStyle = dark; g.lineWidth = Math.max(1, b(0.014));
    g.beginPath(); for (const x of [-0.84, -0.79, -0.74]) { g.moveTo(b(x), b(0.77)); g.lineTo(b(x + 0.01), b(0.7)); } g.stroke();
    // the nemes: a broad striped cloth behind the face, its lappets falling over the chest
    const hx = b(-0.36), hy = b(-0.44) + breath;
    F(g, PAL.gold); g.beginPath(); g.moveTo(hx - b(0.24), hy - b(0.2)); g.quadraticCurveTo(hx, hy - b(0.36), hx + b(0.24), hy - b(0.2));
    g.lineTo(hx + b(0.3), hy + b(0.22)); g.lineTo(hx + b(0.14), hy + b(0.52)); g.lineTo(hx - b(0.14), hy + b(0.52)); g.lineTo(hx - b(0.3), hy + b(0.22)); g.closePath(); g.fill(); edge(g, PAL.gold, b(0.012));
    g.save(); g.clip();
    g.fillStyle = alpha(PAL.teal, 0.85); for (let i = 0; i < 9; i++) g.fillRect(hx - b(0.32), hy - b(0.3) + i * b(0.09), b(0.64), b(0.04));
    g.fillStyle = alpha(shade(PAL.gold, 0.3), 0.35); g.fillRect(hx + b(0.06), hy - b(0.4), b(0.3), b(1));     // the side away from the light
    g.restore();
    // face: a calm oval, lit from the front
    F(g, vol(mixHex(body, PAL.skin2, 0.5), hx - b(0.02), hy, b(0.15), b(0.19))); EL(g, hx - b(0.02), hy + b(0.02), b(0.14), b(0.18)); g.fill(); edge(g, body, b(0.01));
    if (def) { g.strokeStyle = '#3b2e45'; g.lineWidth = 1.4; g.beginPath(); g.arc(hx - b(0.07), hy - b(0.01), b(0.03), 0.2, Math.PI - 0.2); g.arc(hx + b(0.04), hy - b(0.01), b(0.03), 0.2, Math.PI - 0.2); g.stroke(); }
    else { g.fillStyle = '#3b2e45'; EL(g, hx - b(0.07), hy - b(0.01), b(0.03), b(0.02)); g.fill(); EL(g, hx + b(0.04), hy - b(0.01), b(0.03), b(0.02)); g.fill(); }
    g.fillStyle = PAL.coral; EL(g, hx - b(0.015), hy + b(0.11), b(0.04), b(0.018)); g.fill();
    g.fillStyle = tele ? '#ff9d7e' : glow; EL(g, hx - b(0.02), hy - b(0.22), b(0.04), b(0.04)); g.fill();   // a gem in the brow
    F(g, PAL.gold); g.beginPath(); g.moveTo(hx - b(0.06), hy + b(0.19)); g.lineTo(hx + b(0.02), hy + b(0.19)); g.lineTo(hx - b(0.02), hy + b(0.34)); g.closePath(); g.fill();   // the plaited beard
  } else if (kind === 'griffin') {
    // eagle head and wings over a lion's body (talons & paws planted)
    const fl = Math.sin(t * 2.4) * (tele ? 0.24 : 0.12), breath = Math.sin(t * 2.2) * bs * 0.015;
    const wing = (sx, a0) => { g.save(); g.translate(bs * 0.1, -bs * 0.25 + breath); g.rotate(a0 + fl * sx); F(g, sx > 0 ? shade(body, 0.1) : tint(body, 0.05)); for (let i = 0; i < 5; i++) { g.save(); g.rotate(-i * 0.2); poly(g, [[0, 0], [bs * (0.2 - i * 0.015), -bs * (0.95 - i * 0.12)], [bs * 0.34, -bs * (0.7 - i * 0.1)], [bs * 0.18, 0]]); g.fill(); edge(g, body, 1); g.restore(); } g.restore(); };
    wing(-1, -0.5); wing(1, -0.1);
    // legs: eagle forelegs (scaled, gold talons), lion hind legs (a round haunch, the hock bending back); far pair in shade
    const lion = mixHex(body, PAL.gold, 0.28), vol = (c, x, y, rx, ry) => { const gr = g.createRadialGradient(x + rx * 0.2, y - ry * 0.6, Math.min(rx, ry) * 0.1, x, y, Math.max(rx, ry) * 1.25); gr.addColorStop(0, tint(c, 0.28)); gr.addColorStop(0.55, c); gr.addColorStop(1, shade(c, 0.24)); return gr; };
    const limb = (x0, x1, xk, w, col) => { F(g, col); g.beginPath(); g.moveTo(x0 - w, bs * 0.22); g.lineTo(x0 + w, bs * 0.22); g.quadraticCurveTo(xk + w * 0.7, bs * 0.5, x1 + w * 0.5, bs * 0.76); g.lineTo(x1 - w * 0.5, bs * 0.76); g.quadraticCurveTo(xk - w * 0.7, bs * 0.5, x0 - w, bs * 0.22); g.fill(); };
    const scaly = mixHex(PAL.gold, dark, 0.35);
    limb(bs * 0.04, bs * 0.02, bs * 0.06, bs * 0.045, shade(scaly, 0.2)); limb(bs * 0.6, bs * 0.62, bs * 0.68, bs * 0.06, shade(lion, 0.22));
    g.save(); g.translate(0, breath);
    F(g, vol(lion, bs * 0.3, bs * 0.18, bs * 0.45, bs * 0.27)); EL(g, bs * 0.3, bs * 0.18, bs * 0.45, bs * 0.27); g.fill(); edge(g, body, 1.4);
    g.restore();
    limb(bs * 0.46, bs * 0.42, bs * 0.56, bs * 0.065, lion); F(g, tint(lion, 0.15)); EL(g, bs * 0.44, bs * 0.76, bs * 0.08, bs * 0.035); g.fill();
    F(g, vol(lion, bs * 0.52, bs * 0.26 + breath, bs * 0.2, bs * 0.2)); EL(g, bs * 0.52, bs * 0.28 + breath, bs * 0.2, bs * 0.21); g.fill();   // the haunch over the hind leg
    limb(-bs * 0.1, -bs * 0.12, -bs * 0.08, bs * 0.045, scaly);
    g.fillStyle = PAL.gold; for (const lx of [-bs * 0.12, bs * 0.02]) poly(g, [[lx - bs * 0.05, bs * 0.72], [lx - bs * 0.14, bs * 0.8], [lx + bs * 0.06, bs * 0.8]]), g.fill();   // talons on ground
    g.save(); g.translate(0, breath);
    g.strokeStyle = mixHex(body, PAL.gold, 0.28); g.lineWidth = bs * 0.09; g.beginPath(); g.moveTo(bs * 0.7, bs * 0.15); g.quadraticCurveTo(bs * 1.0, bs * 0.1, bs * 0.95, bs * 0.45); g.stroke(); g.fillStyle = PAL.gold; CI(g, bs * 0.95, bs * 0.5, bs * 0.08); g.fill();
    const plume = harm('#f1ead8');
    F(g, vol(plume, -bs * 0.12, -bs * 0.2, bs * 0.3, bs * 0.34)); EL(g, -bs * 0.12, -bs * 0.2, bs * 0.3, bs * 0.34); g.fill(); edge(g, plume, 1.4);   // a white eagle chest and head
    g.strokeStyle = alpha(shade(plume, 0.25), 0.6); g.lineWidth = Math.max(1, bs * 0.012); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-bs * 0.1, -bs * (0.02 + i * 0.1), bs * 0.12, 0.5, Math.PI - 0.5); g.stroke(); }   // breast feathers
    F(g, vol(plume, -bs * 0.22, -bs * 0.55, bs * 0.22, bs * 0.22)); CI(g, -bs * 0.22, -bs * 0.55, bs * 0.22); g.fill(); edge(g, plume, 1.2);
    g.fillStyle = PAL.gold; poly(g, [[-bs * 0.38, -bs * 0.58], [-bs * 0.62, -bs * 0.48], [-bs * 0.4, -bs * 0.4]]); g.fill(); edge(g, PAL.gold, 1.2);   // the beak
    g.fillStyle = tele ? '#ff9d7e' : '#3b2e45'; CI(g, -bs * 0.28, -bs * 0.6, bs * 0.04); g.fill();
    g.fillStyle = PAL.gold; poly(g, [[-bs * 0.16, -bs * 0.72], [-bs * 0.12, -bs * 0.9], [-bs * 0.04, -bs * 0.72]]); g.fill();
    g.restore();
  } else if (kind === 'golem') {
    // an amethyst sovereign: grounded legs, hovering crystal torso, orbiting shards, fists floating free
    const hov = Math.sin(t * 1.6) * bs * 0.03;
    const crystalPoint = (x, y) => [bs * x, bs * y + hov];
    F(g, pigment(g, shade(body, 0.16), -bs * 0.28, bs * 0.35, bs * 0.40, bs * 0.79));
    poly(g, [[-bs * 0.34, bs * 0.79], [-bs * 0.24, bs * 0.48], [-bs * 0.06, bs * 0.34], [bs * 0.12, bs * 0.75], [0, bs * 0.79]]); g.fill();
    poly(g, [[bs * 0.11, bs * 0.79], [bs * 0.27, bs * 0.38], [bs * 0.4, bs * 0.54], [bs * 0.49, bs * 0.78]]); g.fill();
    const hex = [[-0.50, -0.11], [-0.27, -0.62], [0.22, -0.62], [0.50, -0.15], [0.31, 0.42], [-0.29, 0.45]]
      .map(([x, y]) => crystalPoint(x, y));
    const ridge = crystalPoint(-0.05, -0.01), heel = crystalPoint(0.08, 0.43);
    F(g, pigment(g, body, -bs * 0.48, -bs * 0.67 + hov, bs * 0.47, bs * 0.49 + hov));
    poly(g, hex); g.fill();
    F(g, alpha(tint(body, 0.54), 0.66)); poly(g, [hex[0], hex[1], hex[2], ridge]); g.fill();
    F(g, alpha(dark, 0.48)); poly(g, [ridge, hex[2], hex[3], hex[4], heel]); g.fill();
    F(g, alpha(shade(body, 0.21), 0.48)); poly(g, [ridge, heel, hex[5], hex[0]]); g.fill();
    g.strokeStyle = alpha(tint(body, 0.65), 0.57); g.lineWidth = bs * 0.013;
    g.beginPath(); g.moveTo(...hex[2]); g.lineTo(...ridge); g.lineTo(...heel); g.stroke();
    g.fillStyle = tele ? '#ff9d7e' : glow; poly(g, [[-bs * 0.24, -bs * 0.28 + hov], [-bs * 0.06, -bs * 0.22 + hov], [-bs * 0.14, -bs * 0.16 + hov]]); g.fill(); poly(g, [[bs * 0.06, -bs * 0.24 + hov], [bs * 0.24, -bs * 0.3 + hov], [bs * 0.16, -bs * 0.16 + hov]]); g.fill();
    for (const side of [-1, 1]) {
      const x = side * bs * 0.79, y = Math.sin(t * 2 + side) * bs * 0.08;
      F(g, pigment(g, side < 0 ? dark : body, x - bs * 0.16, y - bs * 0.25, x + bs * 0.17, y + bs * 0.21));
      poly(g, [[x - bs * 0.18, y - bs * 0.08], [x - bs * 0.06, y - bs * 0.24], [x + bs * 0.16, y - bs * 0.13], [x + bs * 0.14, y + bs * 0.17], [x - bs * 0.12, y + bs * 0.20]]); g.fill();
      F(g, alpha(tint(body, 0.42), 0.63));
      poly(g, [[x - bs * 0.18, y - bs * 0.08], [x - bs * 0.06, y - bs * 0.24], [x + bs * 0.16, y - bs * 0.13], [x - bs * 0.03, y - bs * 0.01]]); g.fill();
    }
    for (let i = 0; i < 4; i++) { const a = t * 0.9 + i * 1.571; const sx = Math.cos(a) * bs * 0.85, sy = Math.sin(a) * bs * 0.32 - bs * 0.2; star4(g, sx, sy, bs * 0.09, glow, 0.9); }
  } else if (kind === 'eclipse') {
    // a tall ember-lit warden before a black sun
    const px = bs * 0.0, py = -bs * 0.55;
    A.drawGlow(g, px, py, bs * 1.05, glow, 0.36);
    g.strokeStyle = alpha(glow, 0.9); g.lineWidth = Math.max(2, bs * 0.07); CI(g, px, py, bs * 0.55); g.stroke();
    g.fillStyle = pigment(g, harm('#393140'), -bs * 0.47, -bs * 1.0, bs * 0.5, py); CI(g, px, py, bs * 0.46); g.fill();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t * 0.3; star4(g, px + Math.cos(a) * bs * 0.62, py + Math.sin(a) * bs * 0.62, bs * 0.05, glow, 0.7); }
    g.fillStyle = pigment(g, dark, -bs * 0.4, -bs * 0.2, bs * 0.4, bs * 0.8);
    g.beginPath(); g.moveTo(-bs * 0.40, bs * 0.77);
    g.quadraticCurveTo(-bs * 0.24, bs * 0.31, -bs * 0.29, -bs * 0.13);
    g.quadraticCurveTo(0, -bs * 0.24, bs * 0.27, -bs * 0.13);
    g.quadraticCurveTo(bs * 0.28, bs * 0.44, bs * 0.44, bs * 0.77);
    g.quadraticCurveTo(0, bs * 0.84, -bs * 0.40, bs * 0.77); g.fill();
    g.strokeStyle = alpha(lite, 0.38); g.lineWidth = 0.025 * bs;
    g.beginPath(); g.moveTo(-bs * 0.12, bs * 0.21);
    g.quadraticCurveTo(-bs * 0.11, bs * 0.52, -bs * 0.22, bs * 0.67); g.stroke();
    for (let i = 0; i < 5; i++) { g.fillStyle = alpha(glow, 0.7); poly(g, [[-bs * 0.34 + i * bs * 0.17, bs * 0.78], [-bs * 0.28 + i * bs * 0.17, bs * (0.5 + Math.sin(t * 5 + i) * 0.08)], [-bs * 0.2 + i * bs * 0.17, bs * 0.78]]); g.fill(); }
    F(g, pigment(g, body, -bs * 0.37, -bs * 0.48, bs * 0.35, bs * 0.37));
    g.beginPath(); g.moveTo(-bs * 0.34, -bs * 0.39);
    g.quadraticCurveTo(0, -bs * 0.53, bs * 0.35, -bs * 0.40);
    g.quadraticCurveTo(bs * 0.26, -bs * 0.12, bs * 0.23, bs * 0.24);
    g.quadraticCurveTo(0, bs * 0.36, -bs * 0.23, bs * 0.24);
    g.quadraticCurveTo(-bs * 0.24, -bs * 0.09, -bs * 0.34, -bs * 0.39); g.fill();
    g.fillStyle = shade(body, 0.2); for (const k of [-1, 1]) { EL(g, k * bs * 0.4, -bs * 0.4, bs * 0.17, bs * 0.12, k * 0.4); g.fill(); edge(g, body, 1.2); poly(g, [[k * bs * 0.4, -bs * 0.5], [k * bs * 0.52, -bs * 0.74], [k * bs * 0.28, -bs * 0.5]]); g.fill(); }
    F(g, pigment(g, body, -bs * 0.24, -bs * 0.82, bs * 0.22, -bs * 0.46)); CI(g, -bs * 0.02, -bs * 0.62, bs * 0.22); g.fill();
    g.fillStyle = tele ? '#ff9d7e' : glow; g.fillRect(-bs * 0.18, -bs * 0.64, bs * 0.2, Math.max(2, bs * 0.04));
    g.fillStyle = dark; poly(g, [[-bs * 0.12, -bs * 0.82], [-bs * 0.04, -bs * 1.1], [bs * 0.04, -bs * 0.84]]); g.fill();
    g.strokeStyle = harm('#d6d3e0'); g.lineWidth = Math.max(2.4, bs * 0.09); g.lineCap = 'round'; g.beginPath(); g.moveTo(-bs * 0.5, bs * 0.78); g.lineTo(-bs * 0.5, -bs * 0.7); g.stroke();
    g.strokeStyle = glow; g.lineWidth = Math.max(1, bs * 0.03); g.beginPath(); g.moveTo(-bs * 0.5, bs * 0.7); g.lineTo(-bs * 0.5, -bs * 0.62); g.stroke();
    g.fillStyle = PAL.gold; g.fillRect(-bs * 0.6, bs * 0.0, bs * 0.2, bs * 0.05);
  } else if (kind === 'archon') {
    // a celestial sovereign: robes that taper to nothing, haloed rings, wings of light
    const hov = Math.sin(t * 1.4) * bs * 0.06;
    A.drawGlow(g, 0, -bs * 0.2, bs * 1.18, glow, 0.36);
    for (let i = 0; i < 3; i++) { g.strokeStyle = alpha(i % 2 ? glow : '#ffffff', 0.7); g.lineWidth = Math.max(1.4, bs * 0.04); g.beginPath(); g.ellipse(0, -bs * 0.78 + hov, bs * (0.3 + i * 0.13), bs * (0.09 + i * 0.04), 0, 0, TAU); g.stroke(); }
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { g.save(); g.translate(sx * bs * 0.2, -bs * 0.3 + hov); g.rotate(sx * (0.35 + i * 0.28) - Math.sin(t * 1.5) * 0.05); g.fillStyle = alpha(i % 2 ? '#ffffff' : glow, 0.7); poly(g, [[0, 0], [sx * bs * 0.1, -bs * (0.6 - i * 0.06)], [sx * bs * 0.22, -bs * (0.1)]]); g.fill(); g.restore(); }
    const robe = g.createLinearGradient(-bs * 0.32, -bs * 0.57 + hov, bs * 0.33, bs * 0.8);
    robe.addColorStop(0, tint(body, 0.50));
    robe.addColorStop(0.52, body);
    robe.addColorStop(1, alpha(shade(body, 0.19), 0.32));
    g.fillStyle = robe; g.beginPath(); g.moveTo(-bs * 0.20, -bs * 0.57 + hov);
    g.quadraticCurveTo(-bs * 0.41, -bs * 0.12 + hov, -bs * 0.32, bs * 0.31 + hov);
    g.quadraticCurveTo(-bs * 0.25, bs * 0.59 + hov, -bs * 0.02, bs * 0.78 + hov);
    g.quadraticCurveTo(bs * 0.33, bs * 0.65 + hov, bs * 0.35, bs * 0.27 + hov);
    g.quadraticCurveTo(bs * 0.42, -bs * 0.14 + hov, bs * 0.20, -bs * 0.59 + hov);
    g.closePath(); g.fill();
    g.strokeStyle = alpha(PAL.cream, 0.54); g.lineWidth = bs * 0.021;
    g.beginPath(); g.moveTo(-bs * 0.16, -bs * 0.44 + hov);
    g.quadraticCurveTo(-bs * 0.25, -bs * 0.06 + hov, -bs * 0.16, bs * 0.32 + hov);
    g.moveTo(bs * 0.16, -bs * 0.42 + hov);
    g.quadraticCurveTo(bs * 0.25, -bs * 0.08 + hov, bs * 0.21, bs * 0.17 + hov); g.stroke();
    F(g, pigment(g, harm('#f1e6d6'), -bs * 0.18, -bs * 0.89 + hov, bs * 0.18, -bs * 0.53 + hov));
    CI(g, 0, -bs * 0.7 + hov, bs * 0.17); g.fill();
    g.fillStyle = tele ? '#ff9d7e' : '#3b2e45'; g.fillRect(-bs * 0.09, -bs * 0.72 + hov, bs * 0.07, Math.max(1.5, bs * 0.025)); g.fillRect(bs * 0.02, -bs * 0.72 + hov, bs * 0.07, Math.max(1.5, bs * 0.025));
    star4(g, 0, -bs * 0.28 + hov, bs * 0.15, '#fffbe0', 1);
    for (const sx of [-1, 1]) { const a = t * 1.4 * sx; A.drawGlow(g, sx * bs * 0.55, -bs * 0.1 + Math.sin(a) * bs * 0.12, bs * 0.3, glow, 0.7); g.fillStyle = '#fffbe0'; CI(g, sx * bs * 0.55, -bs * 0.1 + Math.sin(a) * bs * 0.12, bs * 0.07); g.fill(); }
  } else {   // sentinel: a mossy stone knight with a sun shield
    // built like plate armour: rounded greaves with knee cops, a breastplate broad at the shoulders and narrow at the waist
    // with a centre ridge, domed pauldrons, a great helm; every piece shaded as a cylinder or a dome under one light
    const cyl = (x0, x1, c) => { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, tint(c, 0.22)); gr.addColorStop(0.35, tint(c, 0.08)); gr.addColorStop(0.75, c); gr.addColorStop(1, shade(c, 0.3)); return gr; };
    const dome = (c, x, y, r) => { const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.08, x, y, r * 1.15); gr.addColorStop(0, tint(c, 0.32)); gr.addColorStop(0.55, c); gr.addColorStop(1, shade(c, 0.3)); return gr; };
    for (const sx of [-1, 1]) {
      const x = sx * bs * 0.17;
      F(g, cyl(x - bs * 0.1, x + bs * 0.1, sx < 0 ? body : shade(body, 0.12))); g.beginPath(); g.moveTo(x - bs * 0.11, bs * 0.3); g.lineTo(x + bs * 0.11, bs * 0.3); g.lineTo(x + bs * 0.08, bs * 0.74); g.lineTo(x - bs * 0.08, bs * 0.74); g.closePath(); g.fill();
      F(g, dome(body, x, bs * 0.48, bs * 0.08)); EL(g, x, bs * 0.48, bs * 0.085, bs * 0.065); g.fill();      // knee cop
    }
    F(g, shade(body, 0.2)); g.beginPath(); g.roundRect(-bs * 0.34, bs * 0.72, bs * 0.3, bs * 0.09, bs * 0.03); g.roundRect(bs * 0.04, bs * 0.72, bs * 0.3, bs * 0.09, bs * 0.03); g.fill();
    // fauld (the banded skirt) and breastplate
    F(g, cyl(-bs * 0.34, bs * 0.34, shade(body, 0.08))); g.beginPath(); g.roundRect(-bs * 0.32, bs * 0.12, bs * 0.64, bs * 0.24, bs * 0.05); g.fill();
    g.strokeStyle = alpha(dark, 0.7); g.lineWidth = Math.max(1, bs * 0.018); g.beginPath(); for (const y of [0.2, 0.28]) { g.moveTo(-bs * 0.32, bs * y); g.lineTo(bs * 0.32, bs * y); } g.stroke();
    F(g, cyl(-bs * 0.44, bs * 0.44, body)); g.beginPath(); g.moveTo(-bs * 0.44, -bs * 0.46); g.quadraticCurveTo(0, -bs * 0.56, bs * 0.44, -bs * 0.46); g.lineTo(bs * 0.3, bs * 0.16); g.quadraticCurveTo(0, bs * 0.22, -bs * 0.3, bs * 0.16); g.closePath(); g.fill(); edge(g, body, 1.8);
    g.strokeStyle = alpha(tint(body, 0.35), 0.8); g.lineWidth = Math.max(1, bs * 0.02); g.beginPath(); g.moveTo(-bs * 0.03, -bs * 0.48); g.lineTo(-bs * 0.02, bs * 0.18); g.stroke();   // centre ridge catches the light
    g.strokeStyle = alpha(dark, 0.55); g.lineWidth = Math.max(1, bs * 0.018); g.beginPath(); g.moveTo(-bs * 0.38, -bs * 0.1); g.quadraticCurveTo(0, -bs * 0.04, bs * 0.38, -bs * 0.1); g.stroke();   // stone seam
    for (const sx of [-1, 1]) { F(g, dome(body, sx * bs * 0.38, -bs * 0.42, bs * 0.16)); EL(g, sx * bs * 0.38, -bs * 0.42, bs * 0.17, bs * 0.13); g.fill(); edge(g, body, 1.2); }   // pauldrons
    g.fillStyle = alpha(PAL.moss, 0.85); EL(g, bs * 0.1, -bs * 0.5, bs * 0.32, bs * 0.08); g.fill(); EL(g, -bs * 0.3, bs * 0.3, bs * 0.14, bs * 0.06); g.fill(); g.fillStyle = PAL.rose; for (const [x, y] of [[0.0, -0.56], [0.2, -0.57], [0.34, -0.5]]) { CI(g, bs * x, bs * y, bs * 0.03); g.fill(); }
    // great helm with a lit visor slit and a crest
    F(g, dome(body, -bs * 0.1, -bs * 0.68, bs * 0.22)); CI(g, -bs * 0.1, -bs * 0.68, bs * 0.22); g.fill(); edge(g, body, 1.6); g.fillStyle = shade(body, 0.35); g.fillRect(-bs * 0.3, -bs * 0.7, bs * 0.4, bs * 0.08);
    g.fillStyle = tele ? '#ff9d7e' : glow; g.fillRect(-bs * 0.28, -bs * 0.68, bs * 0.34, Math.max(2, bs * 0.045));
    g.fillStyle = dark; poly(g, [[-bs * 0.2, -bs * 0.84], [-bs * 0.1, -bs * 1.08], [bs * 0.0, -bs * 0.84]]); g.fill();
    // a sun shield held out front (domed, so it takes the light), a heavy blade raised behind
    F(g, dome(PAL.gold, -bs * 0.45, 0, bs * 0.3)); EL(g, -bs * 0.45, bs * 0.0, bs * 0.22, bs * 0.34); g.fill(); edge(g, PAL.gold, 1.6); g.fillStyle = '#fff6d8'; CI(g, -bs * 0.45, bs * 0.0, bs * 0.1); g.fill();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.strokeStyle = '#fff6d8'; g.lineWidth = 1; g.beginPath(); g.moveTo(-bs * 0.45 + Math.cos(a) * bs * 0.12, Math.sin(a) * bs * 0.16); g.lineTo(-bs * 0.45 + Math.cos(a) * bs * 0.19, Math.sin(a) * bs * 0.26); g.stroke(); }
    g.save(); g.translate(bs * 0.4, -bs * 0.2); g.rotate(0.35 - (tele ? 0.5 : 0));
    F(g, cyl(-bs * 0.06, bs * 0.06, harm('#a9a79f'))); poly(g, [[-bs * 0.06, 0], [-bs * 0.05, -bs * 0.9], [0, -bs * 1.0], [bs * 0.05, -bs * 0.9], [bs * 0.06, 0]]); g.fill(); edge(g, '#a9a79f', 1.4);
    g.strokeStyle = alpha(shade(harm('#a9a79f'), 0.3), 0.7); g.lineWidth = Math.max(1, bs * 0.015); g.beginPath(); g.moveTo(0, -bs * 0.05); g.lineTo(0, -bs * 0.85); g.stroke();   // fuller
    g.fillStyle = PAL.gold; g.fillRect(-bs * 0.14, 0, bs * 0.28, bs * 0.05);
    g.restore();
  }
  g.restore();
}

// ------------------------------------------------------------------ skirmish foes: the same models the kingdom uses, per realm
// a dromedary, built like the igloo (Model Bible benchmark): one drawn silhouette, a diagonal light-to-shade wash,
// contour lines that follow the form, long jointed legs with knee pads and broad feet, an S-shaped neck, a level head
// with a drooping lip. Faces -x, toward the trader. Drawn in body units (1 = s px).
const CAMEL_BODY = new Path2D('M-.56 -.86 Q-.5 -1.0 -.32 -1.02 Q-.12 -1.33 .08 -1.3 Q.3 -1.27 .44 -1.02 Q.64 -.96 .62 -.78 Q.6 -.6 .44 -.57 Q0 -.48 -.38 -.57 Q-.58 -.62 -.56 -.86Z');
const CAMEL_NECK = new Path2D('M-.34 -1.0 Q-.66 -1.0 -.8 -1.3 L-.92 -1.3 Q-.8 -.86 -.52 -.7Z');
const CAMEL_BLANKET = new Path2D('M-.22 -1.18 Q-.06 -1.34 .1 -1.32 Q.26 -1.3 .32 -1.14 L.34 -.94 Q.2 -.9 .06 -.95 Q-.08 -.9 -.22 -.95Z');
function drawCamel(g, x, y, s) {
  // floor-free helpers: EL/CI keep a 0.1 px floor that would swell small parts in body units
  const Eu = (g, x, y, rx, ry, r = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, TAU); };
  const Cu = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  const fur = harm('#cfa56e'), dk = shade(fur, 0.3);
  g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = 'round'; g.lineJoin = 'round';
  const leg = (pts, col) => {   // tapered: a thick upper limb, a thinner cannon, a broad padded foot
    g.strokeStyle = col; g.lineWidth = 0.1; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); g.stroke();
    g.lineWidth = 0.065; g.beginPath(); g.moveTo(pts[1][0], pts[1][1]); g.lineTo(pts[2][0], pts[2][1]); g.stroke();
    g.fillStyle = shade(col, 0.2); Eu(g, pts[1][0], pts[1][1], 0.045, 0.04); g.fill();                                  // knee pad
    g.fillStyle = col; Eu(g, pts[2][0] - 0.02, pts[2][1] + 0.025, 0.075, 0.035); g.fill();                             // padded foot
  };
  const far = shade(fur, 0.2);
  leg([[-0.3, -0.6], [-0.31, -0.3], [-0.3, -0.06]], far); leg([[0.36, -0.62], [0.42, -0.3], [0.37, -0.06]], far);
  g.strokeStyle = fur; g.lineWidth = 0.035; g.beginPath(); g.moveTo(0.6, -0.92); g.quadraticCurveTo(0.7, -0.8, 0.66, -0.62); g.stroke();   // tail
  g.fillStyle = dk; Eu(g, 0.66, -0.6, 0.03, 0.06); g.fill();
  const wash = g.createLinearGradient(-0.55, -1.3, 0.6, -0.5);
  wash.addColorStop(0, tint(fur, 0.32)); wash.addColorStop(0.55, fur); wash.addColorStop(1, shade(fur, 0.2));
  g.fillStyle = wash; g.fill(CAMEL_NECK); g.fill(CAMEL_BODY);
  g.save(); g.clip(CAMEL_BODY);                                                                                       // contours: shoulder, thigh, belly
  g.strokeStyle = alpha(shade(fur, 0.28), 0.5); g.lineWidth = 0.035; g.beginPath();
  g.moveTo(-0.42, -0.98); g.quadraticCurveTo(-0.28, -0.76, -0.36, -0.56);
  g.moveTo(0.52, -1.0); g.quadraticCurveTo(0.3, -0.82, 0.42, -0.56);
  g.moveTo(-0.3, -0.6); g.quadraticCurveTo(0, -0.55, 0.3, -0.6); g.stroke();
  g.restore();
  const bl = g.createLinearGradient(0, -1.32, 0.2, -0.92);
  bl.addColorStop(0, tint(PAL.teal, 0.25)); bl.addColorStop(1, shade(PAL.teal, 0.2));
  g.fillStyle = bl; g.fill(CAMEL_BLANKET);
  g.save(); g.clip(CAMEL_BLANKET); g.fillStyle = PAL.rose; g.fillRect(-0.3, -1.03, 0.7, 0.045); g.restore();
  g.fillStyle = PAL.rose; for (const tx of [-0.18, -0.02, 0.14, 0.3]) { Cu(g, tx, -0.92, 0.022); g.fill(); }          // tassels
  const bu = g.createRadialGradient(0.02, -1.42, 0.01, 0.06, -1.37, 0.22);
  bu.addColorStop(0, tint(harm('#b98558'), 0.3)); bu.addColorStop(1, shade(harm('#b98558'), 0.22));
  g.fillStyle = bu; Eu(g, 0.06, -1.37, 0.2, 0.09, -0.05); g.fill();                                                    // a rolled bundle
  g.strokeStyle = shade(harm('#b98558'), 0.35); g.lineWidth = 0.025; g.beginPath(); g.moveTo(-0.02, -1.45); g.lineTo(-0.02, -1.28); g.moveTo(0.14, -1.45); g.lineTo(0.14, -1.29); g.stroke();
  leg([[-0.42, -0.62], [-0.44, -0.3], [-0.42, -0.06]], fur); leg([[0.46, -0.62], [0.52, -0.3], [0.47, -0.06]], fur);
  const hd = g.createLinearGradient(-1.12, -1.48, -0.86, -1.28);
  hd.addColorStop(0, tint(fur, 0.3)); hd.addColorStop(1, shade(fur, 0.12));
  g.fillStyle = shade(fur, 0.15); Eu(g, -0.86, -1.47, 0.035, 0.055, -0.4); g.fill();                                  // ear
  g.fillStyle = hd; Eu(g, -0.98, -1.38, 0.17, 0.095, 0.12); g.fill();
  Eu(g, -1.1, -1.31, 0.07, 0.045); g.fill();                                                                         // the drooping lip
  g.strokeStyle = dk; g.lineWidth = 0.018; g.beginPath(); g.moveTo(-1.08, -1.35); g.lineTo(-1.15, -1.33); g.stroke();   // mouth
  g.fillStyle = '#3b2e45'; Cu(g, -1.12, -1.39, 0.014); g.fill();                                                    // nostril
  Cu(g, -0.97, -1.42, Math.max(0.022, 0.9 / s)); g.fill();                                                          // eye
  g.strokeStyle = dk; g.lineWidth = 0.02; g.beginPath(); g.arc(-0.97, -1.42, 0.035, Math.PI * 1.1, Math.PI * 1.9); g.stroke();   // heavy lid
  g.restore();
}
const FOES = { crown: ['slime', 'imp'], wild: ['boar', 'shroom'], deep: ['beetle', 'keybug'], star: ['icehare', 'frostmoth'], ocean: ['crab', 'puffer'], desert: ['scorpion', 'locust'], forbidden: ['imp', 'wraith'], sunken: ['gearling', 'tinsoldier'] };
const foeObjs = [0, 1, 2].map((i) => ({ kind: 'slime', size: 1, facing: -1, phase: 0, hit: 0, rank: 0, alt: 0, seed: i * 5 + 2, x: i, atk: 0, cd: 1, moving: true, auraColor: PAL.gloom }));
export function foeKinds(dest) { return FOES[dest] || FOES.crown; }
export function drawFoe(g, i, kind, fx, gy, s, t, o) {
  const e = foeObjs[i];
  e.kind = kind; e.phase = t * 4 + i * 2; e.hit = o.hit; e.atk = o.atk; e.cd = o.cd; e.moving = !o.wind; e.x = fx / 40;
  e.alt = kind === 'frostmoth' || kind === 'locust' || kind === 'jelly' ? 0.9 + Math.sin(t * 3 + i) * 0.3 : 0;
  if (!o.sailing) {
    e.noShadow = false;
    A.drawEnemy(g, fx, gy, s * 0.95, e, t);
    return;
  }
  const wCol = o.waterCol || '#4d8bad', foam = mixHex(wCol, PAL.cream, 0.72), tilt = o.tilt || 0;
  const subCol = mixHex(wCol, shade(wCol, 0.45), 0.55);
  if (kind === 'crab') {
    // Crab rides a bobbing mossy driftwood / sea-rock flotsam embedded in the water
    g.save(); g.translate(fx, gy); g.rotate(tilt);
    g.fillStyle = alpha(subCol, 0.45); EL(g, 0, s * 0.12, s * 0.62, s * 0.18); g.fill();
    g.save(); g.beginPath(); g.rect(-s * 0.9, -s * 1.6, s * 1.8, s * 1.68); g.clip();
    g.fillStyle = harm('#7e5e46');
    poly(g, [[-s * 0.68, s * 0.04], [-s * 0.42, -s * 0.14], [s * 0.36, -s * 0.12], [s * 0.66, s * 0.06], [s * 0.52, s * 0.22], [-s * 0.55, s * 0.22]]); g.fill(); edge(g, '#7e5e46', 1);
    g.fillStyle = alpha(PAL.moss, 0.75); EL(g, -s * 0.18, -s * 0.08, s * 0.26, s * 0.06); g.fill();
    g.restore();
    g.strokeStyle = alpha(foam, 0.58); g.lineWidth = Math.max(1.2, s * 0.04);
    g.beginPath(); g.ellipse(0, s * 0.05, s * 0.72, s * 0.09, 0, 0.05, Math.PI - 0.05); g.stroke();
    e.noShadow = false;
    A.drawEnemy(g, 0, -s * 0.1, s * 0.92, e, t);
    g.restore();
  } else {
    // Puffer / sea creature emerging partially submerged from the waves
    const dip = s * 0.18;
    e.noShadow = true;
    g.save();
    // Submerged lower body silhouette
    g.fillStyle = alpha(subCol, 0.45);
    EL(g, fx, gy + s * 0.08, s * 0.36, s * 0.16); g.fill();
    // Clipped upper body rising above the undulating waterline
    g.save();
    g.beginPath(); g.rect(fx - s * 1.2, gy - s * 2.0, s * 2.4, s * 2.02); g.clip();
    A.drawEnemy(g, fx, gy + dip, s * 0.95, e, t);
    g.restore();
    // Waterline ripples & splash droplets
    g.strokeStyle = alpha(foam, 0.62); g.lineWidth = Math.max(1.2, s * 0.04);
    g.beginPath(); g.ellipse(fx, gy + s * 0.02, s * 0.42, s * 0.08, 0, 0.08, Math.PI - 0.08); g.stroke();
    g.strokeStyle = alpha(tint(wCol, 0.4), 0.45); g.lineWidth = 1;
    const ru = (t * 0.8 + i * 0.4) % 1;
    g.beginPath(); g.ellipse(fx, gy + s * 0.04, s * (0.45 + ru * 0.38), s * (0.07 + ru * 0.06), 0, 0, TAU); g.stroke();
    if (o.hit > 0 || o.atk > 0) {
      for (let k = 0; k < 4; k++) { const u = (t * 2 + k * 0.25) % 1; g.fillStyle = alpha(foam, 0.75 * (1 - u)); CI(g, fx + (k - 1.5) * s * 0.22, gy - Math.sin(u * Math.PI) * s * 0.3, Math.max(1, s * 0.035)); g.fill(); }
    }
    g.restore();
  }
}

// ------------------------------------------------------------------ combat effects (scene layer)
const easeOut = (u) => 1 - (1 - u) * (1 - u);
export function drawFxScene(g, e, heroes, bossX, gy, s, px, py, W, H, opts = {}) {
  if (!Array.isArray(e.fx)) return;
  const sailing = !!opts.sailing, wCol = opts.waterCol || '#4d8bad', foam = mixHex(wCol, PAL.cream, 0.76);
  const waterY = opts.waterY ?? gy, deckY = opts.deckY ?? gy;
  const tx = bossX - s * 0.25, ty = opts.targetY ?? (gy - s * 0.95);
  for (const fx of e.fx) {
    const u = clamp(fx.t / fx.life), fade = 1 - u;
    if (fx.kind === 'aidBeam') {
      const tX = heroes[1]?.x || (px + W * 0.35);
      const base = sailing ? waterY : gy;
      const gr = g.createLinearGradient(tX - s * 2, py, tX + s * 2, base);
      gr.addColorStop(0, alpha(PAL.gold, 0)); gr.addColorStop(0.5, alpha('#fff0aa', 0.46 * fade)); gr.addColorStop(1, alpha(PAL.gold, 0));
      g.fillStyle = gr; g.fillRect(tX - s * 2.2, py, s * 4.4, base - py);
      g.fillStyle = alpha('#ffe9a0', 0.28 * fade); EL(g, tX, sailing ? waterY : deckY, s * 1.4, s * 0.16); g.fill();
      for (let i = 0; i < 8; i++) { const v = (u * 1.2 + i / 8) % 1; star4(g, tX + (((i * 37) % 9) - 4) * s * 0.4, base - v * (base - py), s * 0.12, '#fff6c8', 0.9 * fade); }
    } else if (fx.kind === 'slash') {
      // Aerin's golden blade arc travels cleanly from her sword across to the foe
      const from = heroes[fx.fromIdx || 0] || { x: px + W * 0.3, y: deckY };
      const sx = from.x + s * 0.35, sy = from.y - s * 0.65;
      const travel = Math.min(1, u / 0.42), arcX = lerp(sx, tx, travel), arcY = lerp(sy, ty, travel) - Math.sin(travel * Math.PI) * s * 0.22;
      if (u < 0.6) {
        g.save(); g.translate(arcX, arcY);
        const ang = Math.atan2(ty - sy, tx - sx); g.rotate(ang);
        g.fillStyle = alpha(fx.col, 0.88 * (1 - u / 0.65));
        g.beginPath(); g.arc(0, 0, s * (fx.emp ? 0.65 : 0.48), -1.1, 1.1); g.arc(-s * 0.14, 0, s * (fx.emp ? 0.52 : 0.38), 1.1, -1.1, true); g.closePath(); g.fill();
        g.restore();
      }
      if (u > 0.22) {
        const lu = (u - 0.22) / 0.78, sweep = easeOut(Math.min(1, lu * 1.8));
        g.save(); g.translate(tx, ty);
        const R = s * (1.0 + (fx.emp ? 0.32 : 0)), a0 = -2.2, a1 = a0 + 2.1 * sweep;
        g.beginPath(); g.arc(0, 0, R, a0, a1); g.arc(-s * 0.08, s * 0.1, R * 0.8, a1, a0, true); g.closePath();
        g.fillStyle = alpha(fx.col, 0.9 * (1 - lu)); g.fill(); g.lineWidth = Math.max(1, s * 0.05); g.strokeStyle = alpha('#fffbe8', 0.85 * (1 - lu)); g.stroke();
        g.restore();
        impactStar(g, tx, ty, s * (fx.emp ? 0.85 : 0.62), fx.emp ? '#ffe9a0' : '#fff3c8', lu, fx.fromIdx * 1.3);
        if (sailing) for (let k = 0; k < 5; k++) { const a = -2.4 + k * 0.45; g.fillStyle = alpha(foam, 0.75 * (1 - lu)); CI(g, tx + Math.cos(a) * s * (0.4 + lu * 0.9), waterY - Math.sin(-a) * s * (0.2 + lu * 0.6), Math.max(1, s * 0.04 * (1 - lu))); g.fill(); }
      }
    } else if (fx.kind === 'comet') {
      const from = heroes[fx.fromIdx || 1] || { x: px + W * 0.3, y: deckY };
      const sx = from.x + s * 0.32, sy = from.y - s * 1.42;
      if (u < 0.24) { star4(g, sx, sy, s * 0.28 * Math.sin((u / 0.24) * Math.PI), '#fff6d8', 0.9); }
      const k = Math.min(1, u / 0.7), arc = (kk) => ({ x: lerp(sx, tx, kk), y: lerp(sy, ty, kk) - Math.sin(kk * Math.PI) * s * 1.1 });
      if (u < 0.78) {
        for (let i = 7; i >= 0; i--) { const q = arc(Math.max(0, k - i * 0.05)); g.fillStyle = alpha(fx.col, 0.48 * (1 - i / 8) * fade); CI(g, q.x, q.y, s * (0.24 - i * 0.02)); g.fill(); }
        const h = arc(k); A.drawGlowSignal(g, h.x, h.y, s * 1.45, fx.col, 0.85); star4(g, h.x, h.y, s * (fx.emp ? 0.42 : 0.3), '#ffffff', 1);
      }
      if (u > 0.66) {
        const v = (u - 0.66) / 0.34;
        impactStar(g, tx, ty, s * (fx.emp ? 0.95 : 0.7), fx.col, v, 0.5);
        for (let i = 0; i < 6; i++) { const a = i * 1.047 + v; g.fillStyle = alpha(fx.col, 0.8 * (1 - v)); EL(g, tx + Math.cos(a) * s * (0.45 + v * 0.9), ty + Math.sin(a) * s * (0.45 + v * 0.9), s * 0.1, s * 0.06, a); g.fill(); }
        if (sailing) { g.strokeStyle = alpha(foam, 0.65 * (1 - v)); g.lineWidth = 1.6; EL(g, bossX, waterY, s * (0.5 + v * 1.3), s * (0.14 + v * 0.22)); g.stroke(); }
      }
    } else if (fx.kind === 'volley') {
      const from = heroes[fx.fromIdx || 2] || { x: px + W * 0.25, y: deckY };
      const k = Math.min(1, u / 0.62), sx = from.x + s * 0.36, sy = from.y - s * 0.62;
      for (let a = -1; a <= 1; a++) {
        const ex = tx + a * s * 0.22, ey = ty + a * s * 0.26, lift = s * (0.65 + a * 0.08);
        const ax = lerp(sx, ex, k), ay = lerp(sy, ey, k) - Math.sin(k * Math.PI) * lift;
        if (u < 0.68) {
          const dx = ex - sx, dy = (ey - sy) - Math.cos(k * Math.PI) * Math.PI * lift;
          const ang = Math.atan2(dy, dx);
          g.save(); g.translate(ax, ay); g.rotate(ang);
          g.strokeStyle = alpha(fx.col, 0.45 * fade); g.lineWidth = Math.max(1, s * 0.055); g.beginPath(); g.moveTo(-s * 0.85, 0); g.lineTo(-s * 0.3, 0); g.stroke();
          g.strokeStyle = '#3b2e45'; g.lineWidth = Math.max(1.8, s * 0.085); g.beginPath(); g.moveTo(-s * 0.3, 0); g.lineTo(s * 0.12, 0); g.stroke();
          g.strokeStyle = '#fffbe8'; g.lineWidth = Math.max(1, s * 0.04); g.beginPath(); g.moveTo(-s * 0.3, 0); g.lineTo(s * 0.12, 0); g.stroke();
          g.fillStyle = fx.col; poly(g, [[s * 0.1, -s * 0.07], [s * 0.26, 0], [s * 0.1, s * 0.07]]); g.fill(); poly(g, [[-s * 0.3, 0], [-s * 0.42, -s * 0.07], [-s * 0.22, 0]]); g.fill(); poly(g, [[-s * 0.3, 0], [-s * 0.42, s * 0.07], [-s * 0.22, 0]]); g.fill();
          g.restore();
        } else impactStar(g, ex, ey, s * 0.38, fx.col, (u - 0.68) / 0.32, a);
      }
    } else if (fx.kind === 'shockwave') {
      const startX = bossX - s * 0.45, endX = (heroes[0]?.x || startX - s * 3) + (sailing ? s * 0.9 : s * 0.35);
      const v = easeOut(Math.min(1, u / 0.72)), curX = lerp(startX, endX, v);
      if (sailing) {
        // Rolling foaming tidal wave crest racing across the water to smash against the bow
        const crestH = s * (0.42 + Math.sin(v * Math.PI) * 0.35) * fade;
        g.fillStyle = alpha(tint(wCol, 0.22), 0.78 * fade);
        g.beginPath();
        g.moveTo(curX + s * 0.65, waterY + s * 0.12);
        g.quadraticCurveTo(curX + s * 0.15, waterY - crestH, curX - s * 0.25, waterY - crestH * 0.75);
        g.quadraticCurveTo(curX - s * 0.08, waterY - crestH * 0.25, curX - s * 0.35, waterY + s * 0.12);
        g.closePath(); g.fill();
        g.strokeStyle = alpha(foam, 0.85 * fade); g.lineWidth = Math.max(1.8, s * 0.07); g.lineCap = 'round';
        g.beginPath(); g.moveTo(curX + s * 0.2, waterY - crestH * 0.7); g.quadraticCurveTo(curX - s * 0.1, waterY - crestH * 0.95, curX - s * 0.28, waterY - crestH * 0.55); g.stroke();
        // Bow splash when wave strikes the ship hull
        if (u > 0.45) {
          const su = (u - 0.45) / 0.55;
          for (let k = 0; k < 7; k++) {
            const dx = -s * (0.15 + k * 0.18) * su, dy = -Math.sin(su * Math.PI) * s * (0.4 + (k % 3) * 0.22);
            g.fillStyle = alpha(foam, 0.85 * (1 - su));
            CI(g, endX + dx, waterY + dy, Math.max(1.2, s * 0.06 * (1 - su * 0.5))); g.fill();
          }
          if (su < 0.55) impactStar(g, endX - s * 0.1, deckY - s * 0.4, s * 0.55, '#ffd8c2', su / 0.55, 1);
        }
      } else {
        // Ground-hugging shockwave & kicked-up dust racing along gy
        g.strokeStyle = alpha(PAL.coral, 0.82 * fade); g.lineWidth = Math.max(2, s * 0.1 * fade + 1);
        g.beginPath(); g.ellipse(curX, gy - s * 0.04, s * (0.28 + v * 1.4), s * (0.09 + v * 0.18), 0, 0, TAU); g.stroke();
        g.strokeStyle = alpha('#fffbe8', 0.88 * fade); g.lineWidth = Math.max(1, s * 0.04);
        g.beginPath(); g.moveTo(startX, gy); for (let i = 1; i <= 5; i++) g.lineTo(lerp(startX, curX, i / 5), gy - (i % 2 ? 0.08 : 0.02) * s); g.stroke();
        for (let k = 0; k < 3; k++) { g.fillStyle = alpha(PAL.sand || PAL.cream, 0.35 * fade); CI(g, curX + k * s * 0.22, gy - s * 0.08 - v * s * 0.15, s * (0.12 + v * 0.1)); g.fill(); }
        if (u > 0.45 && u < 0.85) impactStar(g, endX, gy - s * 0.65, s * 0.58, PAL.coral, (u - 0.45) / 0.4, 1);
      }
    } else if (fx.kind === 'mend') {
      const cx = heroes[1]?.x || px + W * 0.3;
      for (let i = 0; i < 7; i++) { const v = (u + i / 7) % 1, x = cx + (((i * 53) % 7) - 3) * s * 0.35; g.fillStyle = alpha('#9ee8c8', 0.9 * (1 - v) * fade + 0.1); const r = s * 0.13; g.fillRect(x - r * 0.3, deckY - s * 0.3 - v * s * 1.8 - r, r * 0.6, r * 2); g.fillRect(x - r, deckY - s * 0.3 - v * s * 1.8 - r * 0.3, r * 2, r * 0.6); }
      g.strokeStyle = alpha('#9ee8c8', 0.6 * fade); g.lineWidth = 2; g.beginPath(); g.ellipse(cx, deckY - s * 0.05, s * (0.4 + u * 1.6), s * (0.12 + u * 0.3), 0, 0, TAU); g.stroke();
    } else if (fx.kind === 'spark') {
      const ang = (fx.idx / (fx.n || 8)) * TAU + u * 2;
      star4(g, bossX + Math.cos(ang) * s * (0.4 + u * 1.5), ty - u * s * 1.1 + Math.sin(ang) * s * 0.4, s * 0.12 * (1 + (fx.idx % 3) * 0.3), fx.col, fade);
    }
  }
}
// sound-effect lettering for the strongest moments (text layer: drawn after the painted pass so it stays crisp)
export function drawFxText(g, e, bossX, gy, s, M) {
  if (!Array.isArray(e.fx)) return;
  let shown = 0;
  for (const fx of e.fx) {
    const u = clamp(fx.t / fx.life);
    let key = null, col = '#ffe08a', x = bossX - s * 0.2, y = gy - s * 1.9, a = 0;
    if (fx.kind === 'slash' && u > 0.28) { key = 'adv.sfx.slash'; a = Math.min(1, (u - 0.28) * 6) * (1 - u) * 1.8; }
    else if (fx.kind === 'comet' && u > 0.7) { key = 'adv.sfx.comet'; col = '#d9c8ff'; a = Math.min(1, (u - 0.7) * 8) * (1 - u) * 2.6; }
    else if (fx.kind === 'volley' && u > 0.66) { key = 'adv.sfx.volley'; col = '#bdf2d8'; a = Math.min(1, (u - 0.66) * 8) * (1 - u) * 2.6; }
    else if (fx.kind === 'shockwave' && u < 0.6) { key = 'adv.sfx.boom'; col = '#ffb09c'; x = bossX - s * 2.2; y = gy - s * 1.2; a = Math.min(1, u * 8) * (1 - u) * 1.6; }
    else if (fx.kind === 'aidBeam' && u < 0.7) { key = 'adv.sfx.aid'; col = '#fff0aa'; x = M.x + M.W * 0.4; y = gy - s * 2.2; a = Math.min(1, u * 6) * (1 - u) * 1.6; }
    if (!key || a <= 0.02) continue;
    if (++shown > 2) break;
    const size = clamp(s * (fx.emp ? 0.95 : 0.7), 11, 30), pop = 1 + Math.max(0, 0.3 - u) * 1.4;
    sfxText(g, tr(key), clamp(x, M.x + size * 1.6, M.x + M.W - size * 1.6), clamp(y, M.y + 70, gy), size, col, a, fx.fromIdx === 1 ? 0.1 : -0.12, pop);
  }
}

// ------------------------------------------------------------------ cut-in panel: the hero's close-up when a skill lands
export function drawCutIn(g, e, M, AState, outfits, HERO_DEFS, t) {
  if (!Array.isArray(e.fx) || M.W < 300 || M.H < 200) return;
  let fx = null;
  for (const f of e.fx) if ((f.kind === 'slash' || f.kind === 'comet' || f.kind === 'volley') && f.emp && f.t < f.life) fx = f;
  if (!fx) return;
  const u = clamp(fx.t / fx.life), slide = Math.min(1, u * 7) * (u > 0.82 ? (1 - u) / 0.18 : 1);
  if (slide <= 0.02) return;
  const i = fx.fromIdx || 0, def = HERO_DEFS[i], hData = AState.party[i], out = outfits[hData?.outfit] || outfits.meadow;
  const w = Math.min(M.W * 0.32, 124), h = w * 0.82, x = M.x + M.W - w - 8 + (1 - slide) * (w + 20), y = M.y + 68;
  g.save();
  g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + w, y); g.lineTo(x + w - 10, y + h); g.lineTo(x, y + h); g.closePath();
  g.save(); g.clip();
  const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, mixHex(HRING[i], '#fffbe8', 0.55)); gr.addColorStop(1, HRING[i]);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  speedLines(g, x + w * 0.5, y + h * 0.58, h * 0.22, h * 1.2, 22, '#ffffff', 0.55, t * 0.2, t);
  const k = h * 0.5;
  drawHero(g, x + w * 0.52, y + h * 1.04, k, i, def, hData, out, { facing: 1, cast: 1, glance: 0, noGround: true, emote: 'shout' }, t);
  g.restore();
  g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#3b2e45'; g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + w, y); g.lineTo(x + w - 10, y + h); g.lineTo(x, y + h); g.closePath(); g.stroke();
  g.lineWidth = 1; g.strokeStyle = '#fffbe8'; g.stroke();
  // the skill's name on a ribbon across the bottom edge
  const name = tr('adv.skill.' + def.skills[1]);
  g.font = '800 italic 11px "Segoe UI", "Leelawadee UI", sans-serif';
  const tw = Math.min(w - 4, g.measureText(name).width + 18), rx = x + w - tw - 2, ry = y + h - 8;
  g.fillStyle = '#fffbe8'; poly(g, [[rx + 6, ry], [rx + tw, ry], [rx + tw - 6, ry + 17], [rx, ry + 17]]); g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#3b2e45'; g.stroke();
  g.fillStyle = '#3b2e45'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, rx + tw / 2, ry + 9, tw - 10);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.restore();
}
