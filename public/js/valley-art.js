// Small architecture has one readable outside contour, then lighter
// construction lines and a few marks that describe the material.
import { PAL, H, alpha, mixHex, shade, tint, TAU } from './util.js';
import { box3, contact, mass, post, rim, snowCap } from './craft.js';
import { OVERLOOK } from './artdir.js';
import { contourWidth } from './contours.js';

function polygon(points) {
  const p = new Path2D();
  p.moveTo(...points[0]);
  for (const pt of points.slice(1)) p.lineTo(...pt);
  p.closePath();
  return p;
}

function wash(g, x, y, x2, y2, light, dark) {
  const c = g.createLinearGradient(x, y, x2, y2);
  c.addColorStop(0, light);
  c.addColorStop(1, dark);
  return c;
}

function line(g, path, px, color, weight = 1, exterior = false) {
  g.strokeStyle = OVERLOOK && exterior && color.startsWith('#') ? mixHex(PAL.ink, color, 0.24) : color;
  g.lineWidth = OVERLOOK ? contourWidth(px, exterior ? 1 : Math.min(0.74, weight * 0.57)) : px * weight;
  g.stroke(path);
}

function painted(g, path, color) {
  g.fillStyle = color;
  g.fill(path);
}

export function barnModel(g, w, h, px, { high, lvl, lit, spriteSnow = false }) {
  const l = -w / 2, r = w / 2, eave = -h * 0.87;
  const dx = high ? 0.66 : 0.49, dy = high ? 0.56 : 0.26;
  const wall = mixHex(PAL.coral, PAL.wood, 0.29);
  const roof = lvl === 3 ? PAL.roofBlue : lvl === 2 ? PAL.roofRed : PAL.roofSand;
  const edge = shade(PAL.wood2, 0.55);
  const timber = mixHex(PAL.cream, PAL.wood, 0.42);
  const roofEdge = shade(roof, 0.47);
  g.lineCap = 'round'; g.lineJoin = 'round';
  contact(g, 0.12, 0, w * 0.64, high ? 0.34 : 0.24);

  const front = polygon([[l, 0], [r, 0.02], [r - 0.035, eave], [l + 0.025, eave]]);
  const side = polygon([[r, 0.02], [r + dx, -dy], [r + dx, eave - dy], [r - 0.035, eave]]);
  painted(g, front, wash(g, l, eave, r, 0, tint(wall, 0.17), shade(wall, 0.12)));
  painted(g, side, shade(wall, 0.36));
  g.save(); g.clip(front);
  g.fillStyle = alpha(edge, 0.23); g.fillRect(l, eave, w, h * 0.19);
  g.fillStyle = PAL.stone2; g.fillRect(l, -0.16, w, 0.18);
  const planks = new Path2D();
  for (let i = 1; i < 7; i++) {
    const x = l + w * i / 7;
    planks.moveTo(x, eave + 0.07); planks.lineTo(x - 0.015, -0.16);
  }
  line(g, planks, px, alpha(shade(wall, 0.42), 0.49), 0.84);
  g.restore();
  line(g, side, px, edge, 1.12);
  line(g, front, px, edge, 1.38, true);

  // The two breaks in pitch continue onto both roof planes. The long run of
  // shingles follows the ridge and the lip throws shade over the door.
  const ridge = [-0.08, eave - (high ? 1.07 : 0.94)];
  const hip = [r * 0.52, eave - 0.65];
  const right = [r + 0.14, eave + 0.01];
  const left = [l - 0.16, eave + 0.03];
  const shoulder = [l * 0.60, eave - 0.68];
  const back = ([x, y]) => [x + dx, y - dy];
  const roofOutline = polygon([left, shoulder, ridge, back(ridge), back(hip), back(right), right]);
  const upper = polygon([ridge, back(ridge), back(hip), hip]);
  const lower = polygon([hip, back(hip), back(right), right]);
  const gable = polygon([left, shoulder, ridge, hip, right]);
  painted(g, upper, wash(g, ridge[0], ridge[1], hip[0], hip[1], tint(roof, 0.22), shade(roof, 0.05)));
  painted(g, lower, shade(roof, 0.25));
  painted(g, gable, wash(g, left[0], ridge[1], right[0], eave, tint(roof, 0.26), roof));
  const roofMarks = new Path2D();
  roofMarks.moveTo(...hip); roofMarks.lineTo(...back(hip));
  roofMarks.moveTo(...ridge); roofMarks.lineTo(...hip); roofMarks.lineTo(...right);
  for (const [a, b] of [[ridge, hip], [hip, right]]) {
    const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
    roofMarks.moveTo(x, y); roofMarks.lineTo(...back([x, y]));
  }
  line(g, roofMarks, px, alpha(roofEdge, 0.55), 0.88);
  line(g, roofOutline, px, roofEdge, 1.48, true);
  const fascia = new Path2D();
  fascia.moveTo(...left); fascia.lineTo(...right); fascia.lineTo(...back(right));
  line(g, fascia, px, roofEdge, 1.75);
  if (!spriteSnow && PAL.snow) snowCap(g, ridge[0], back(ridge)[0], ridge[1] - 0.06, 0.11, px);

  const doorW = w * 0.48, doorH = h * 0.65, doorTop = -doorH - 0.07;
  const door = new Path2D();
  door.roundRect(-doorW / 2, doorTop, doorW, doorH, 0.07);
  painted(g, door, wash(g, 0, doorTop, 0, -0.07, shade(wall, 0.48), shade(wall, 0.24)));
  line(g, door, px, edge, 1.2);
  const brace = new Path2D(), x = doorW / 2 - 0.09;
  brace.moveTo(-x, doorTop + 0.13); brace.lineTo(0, -0.17); brace.lineTo(x, doorTop + 0.13);
  brace.moveTo(0, doorTop + 0.05); brace.lineTo(0, -0.13);
  line(g, brace, px, shade(timber, 0.05), 1.5);
  const loft = new Path2D();
  loft.roundRect(-0.23, eave - 0.49, 0.43, 0.31, 0.045);
  painted(g, loft, lit ? PAL.glassLit : shade(roof, 0.5));
  line(g, loft, px, roofEdge, 1.2);
  const sill = new Path2D(); sill.moveTo(-0.26, eave - 0.16); sill.lineTo(0.23, eave - 0.16);
  line(g, sill, px, timber, 1.25);
  if (lvl > 1) {
    box3(g, l + 0.22, 0.02, 0.4, 0.27, 0.16, PAL.wheat, px, { planks: 2 });
  }
  if (lvl > 2) {
    box3(g, r - 0.20, 0.04, 0.32, 0.36, 0.2, PAL.wood, px, { planks: 2 });
  }
}

export function iglooModel(g, px, high, lit) {
  const pale = H('#eaf4fa'), blue = H('#8baec8');
  const edge = shade(blue, 0.43), seam = alpha(shade(blue, 0.4), 0.53);
  const apex = high ? -1.22 : -1.37;
  const back = Math.abs(apex);
  const dome = new Path2D(`M-1.42 -.05 C-1.4 ${-back * 0.61} -.8 ${apex} -.07 ${apex}
    C.7 ${apex} 1.22 ${-back * 0.72} 1.37 -.17 Q1.13 .12 -.42 .11 Q-1.15 .1 -1.42 -.05Z`);
  const tunnel = new Path2D('M.22 .075 Q.22 -.45 .52 -.64 Q.79 -.79 1.04 -.59 Q1.37 -.47 1.44 .085 Q.86 .31 .22 .075Z');
  const rim = new Path2D('M.63 .166 Q.63 -.43 1.04 -.48 Q1.32 -.47 1.37 .109 Q1.03 .24 .63 .166Z');
  const door = new Path2D('M.76 .163 Q.76 -.309 1.04 -.339 Q1.245 -.337 1.277 .139 Q1.05 .206 .76 .163Z');
  g.lineCap = 'round'; g.lineJoin = 'round';
  contact(g, 0.05, 0.10, 1.53, high ? 0.37 : 0.27);
  painted(g, dome, wash(g, -0.89, apex, 0.94, 0.16, tint(pale, 0.46), blue));
  g.save(); g.clip(dome);
  const courses = new Path2D(`M-1.46 -.52 Q-.23 -.15 1.45 -.53 M-1.30 ${-back * 0.72} Q-.14 ${-back * 0.43} 1.34 ${-back * 0.78}
    M-.55 ${apex} Q-.65 ${-back * 0.86} -.66 ${-back * 0.61} M.38 ${apex} Q.51 ${-back * 0.83} .54 ${-back * 0.61}
    M-.23 ${-back * 0.56} Q-.30 -.49 -.28 -.34 M.78 ${-back * 0.63} Q.87 -.61 .91 -.42
    M-.80 -.37 Q-.84 -.19 -.83 .12 M.10 -.34 Q.12 -.15 .11 .14`);
  g.save(); g.translate(-0.018, 0.047);
  line(g, courses, px, alpha(pale, 0.6), 1.05);
  g.restore();
  line(g, courses, px, seam, 0.87);
  g.restore();
  line(g, dome, px, OVERLOOK ? edge : alpha(edge, 0.86), 1.35, true);
  painted(g, tunnel, wash(g, 0.28, -0.62, 1.34, 0.15, tint(pale, 0.26), shade(blue, 0.07)));
  line(g, tunnel, px, edge, 1.26, true);
  const tunnelCourse = new Path2D('M.43 .135 Q.47 -.46 .77 -.66 M.26 -.22 Q.4 -.15 .64 -.13');
  line(g, tunnelCourse, px, seam, 0.82);
  painted(g, rim, wash(g, 0.72, -0.51, 1.28, 0.17, tint(pale, 0.20), blue));
  line(g, rim, px, seam, 0.9);
  painted(g, door, wash(g, 0.95, -0.35, 1.02, 0.18, shade(blue, 0.66), lit ? PAL.glassLit : shade(blue, 0.37)));
}

export function farmModel(g, kind, px) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  const woodEdge = shade(PAL.wood, 0.55);
  if (kind === 'trough') {
    contact(g, 0, 0, 0.72, 0.19);
    box3(g, -0.46, 0, 0.15, 0.24, 0.13, PAL.wood2, px);
    box3(g, 0.43, 0, 0.15, 0.24, 0.13, PAL.wood2, px);
    box3(g, -0.04, -0.12, 1.3, 0.29, 0.18, PAL.wood, px, { top: false, planks: 2 });
    rim(g, 0, -0.41, 0.69, 0.20, 0.065, PAL.wood, px, { inside: PAL.waterDeep });
    const water = new Path2D('M-.42 -.38 Q-.1 -.42 .31 -.38');
    line(g, water, px, tint(PAL.water, 0.34), 0.95);
  } else if (kind === 'hives') {
    for (const [x, y] of [[0.35, -0.06], [-0.36, 0]]) {
      contact(g, x, y, 0.38, 0.13);
      box3(g, x, y - 0.05, 0.53, 0.18, 0.13, PAL.wood, px);
      const hive = new Path2D();
      hive.ellipse(x, y - 0.43, 0.28, 0.29, 0, 0, TAU);
      mass(g, hive, x, y - 0.43, 0.28, 0.29, PAL.wheat, px);
      const wicker = new Path2D();
      for (const d of [0.37, 0.51, 0.62]) {
        const hw = d === 0.62 ? 0.17 : 0.24;
        wicker.moveTo(x - hw, y - d); wicker.quadraticCurveTo(x, y - d + 0.09, x + hw, y - d);
      }
      line(g, wicker, px, alpha(woodEdge, 0.63), 0.86);
      g.fillStyle = woodEdge; g.beginPath(); g.ellipse(x + 0.02, y - 0.27, 0.08, 0.055, 0, 0, TAU); g.fill();
    }
  } else {
    contact(g, 0, 0, 0.27, 0.13);
    const pole = new Path2D('M.02 -.01 L-.015 -1.36 M-.57 -.95 Q0 -1.0 .52 -.91');
    line(g, pole, px, woodEdge, 2.55);
    line(g, pole, px, PAL.wood, 1.3);
    const coat = new Path2D('M-.57 -.97 Q-.2 -1.12 -.12 -1.04 L.15 -1.03 Q.33 -1.03 .53 -.94 L.47 -.78 L.18 -.84 L.24 -.47 Q-.06 -.37 -.29 -.54 L-.17 -.84 L-.51 -.79Z');
    painted(g, coat, wash(g, -0.35, -1.04, 0.3, -0.41, tint(PAL.teal, 0.18), shade(PAL.teal, 0.22)));
    line(g, coat, px, shade(PAL.teal, 0.49), 1.13, true);
    const fold = new Path2D('M.08 -.87 Q.05 -.66 .12 -.52 M-.17 -.84 L-.24 -.93');
    line(g, fold, px, alpha(shade(PAL.teal, 0.52), 0.65), 0.82);
    const head = new Path2D(); head.ellipse(0.02, -1.22, 0.15, 0.17, 0.13, 0, TAU);
    painted(g, head, PAL.wheat);
    const hat = new Path2D('M-.31 -1.30 Q-.25 -1.37 -.14 -1.37 Q-.1 -1.68 .13 -1.59 Q.24 -1.52 .22 -1.39 Q.34 -1.39 .36 -1.34 Q.19 -1.22 -.31 -1.30Z');
    painted(g, hat, wash(g, -0.17, -1.57, 0.23, -1.32, tint(PAL.roofSand, 0.19), shade(PAL.roofSand, 0.20)));
    line(g, hat, px, woodEdge, 1.2);
    const stitches = new Path2D('M-.01 -1.19 L.11 -1.17 M.04 -1.20 L.032 -1.16');
    line(g, stitches, px, woodEdge, 0.88);
  }
}

export const provinceModels = {
  nets(g, px) {
    contact(g, 0, 0, 1.13, 0.23);
    post(g, -1, 0, -1.35, 0.083, PAL.wood, px, { seed: 4 });
    post(g, 0.96, 0, -1.32, 0.083, PAL.wood, px, { seed: 17 });
    const net = new Path2D('M-.96 -1.29 Q0 -.94 .91 -1.26 L.75 -.43 Q-.18 -.1 -.92 -.45Z');
    painted(g, net, alpha(PAL.wheat, 0.23));
    g.save(); g.clip(net);
    const mesh = new Path2D();
    for (let i = -5; i < 6; i++) {
      const x = i * 0.27;
      mesh.moveTo(x - 0.5, -1.32); mesh.lineTo(x + 0.55, -0.31);
      mesh.moveTo(x + 0.4, -1.32); mesh.lineTo(x - 0.7, -0.31);
    }
    line(g, mesh, px, alpha(shade(PAL.wood, 0.32), 0.44), 0.7);
    g.restore();
    line(g, net, px, shade(PAL.wood2, 0.33), 1.15);
    box3(g, -0.51, 0, 0.48, 0.29, 0.19, PAL.teal, px, { planks: 2 });
  },
  crabpot(g, px) {
    contact(g, 0, 0.01, 0.6, 0.19);
    box3(g, 0, 0, 0.87, 0.46, 0.27, PAL.wood2, px);
    const gap = new Path2D(); gap.roundRect(-0.35, -0.37, 0.71, 0.27, 0.07);
    painted(g, gap, shade(PAL.woodDark, 0.31));
    const weave = new Path2D('M-.29 -.36 L-.25 -.10 M-.10 -.36 L-.07 -.10 M.10 -.36 L.13 -.10 M.28 -.36 L.31 -.10 M-.35 -.22 L.35 -.22 M-.32 -.46 L-.16 -.56 M-.08 -.46 L.06 -.56 M.18 -.46 L.32 -.56');
    line(g, weave, px, tint(PAL.wood, 0.21), 1.05);
    const loop = new Path2D('M-.10 -.53 Q-.09 -.76 .08 -.72 Q.25 -.69 .09 -.53');
    line(g, loop, px, shade(PAL.wood2, 0.42), 1.1);
  },
  buoy(g, px, t) {
    const bob = Math.sin(t * 1.4) * 0.045;
    const buoy = new Path2D('M-.27 -.12 Q-.41 -.35 -.23 -.56 Q-.05 -.72 .16 -.59 Q.38 -.49 .29 -.18 Q.26 -.06 -.02 -.04 Q-.17 -.05 -.27 -.12Z');
    const strap = new Path2D('M-.36 -.34 Q-.03 -.24 .33 -.37 L.33 -.28 Q-.03 -.16 -.36 -.25Z');
    const rope = new Path2D('M-.02 -.63 Q-.09 -.84 .075 -.79 Q.16 -.71 .08 -.64');
    const ripple = new Path2D('M-.47 -.08 Q-.15 .12 .41 -.08 M-.34 .045 Q-.04 .17 .25 .06');
    line(g, ripple, px, alpha(PAL.waterDeep, 0.52), 0.88);
    g.translate(0, bob);
    line(g, rope, px, shade(PAL.wood, 0.38), 1.18);
    painted(g, buoy, wash(g, -0.27, -0.60, 0.24, -0.08, tint(PAL.coral, 0.22), shade(PAL.coral, 0.26)));
    g.save(); g.clip(buoy); painted(g, strap, PAL.cream); g.restore();
    line(g, buoy, px, shade(PAL.coral, 0.50), 1.3);
  },
  shell(g, px) {
    contact(g, 0, 0, 0.38, 0.11);
    const shell = new Path2D('M-.13 .01 Q-.46 -.13 -.36 -.29 Q-.36 -.37 -.26 -.38 Q-.20 -.49 -.10 -.44 Q0 -.52 .10 -.45 Q.23 -.47 .27 -.37 Q.41 -.36 .36 -.22 Q.33 -.11 .10 .01Z');
    painted(g, shell, wash(g, -0.21, -0.43, 0.14, 0, tint(PAL.peach, 0.32), shade(PAL.peach, 0.34)));
    line(g, shell, px, shade(PAL.peach, 0.44), 1.25);
    const ribs = new Path2D('M-.24 -.34 Q-.17 -.14 -.06 -.02 M-.08 -.41 Q-.03 -.22 0 -.02 M.10 -.41 Q.13 -.25 .07 -.04 M.26 -.33 Q.22 -.17 .12 -.04');
    line(g, ribs, px, alpha(shade(PAL.peach, 0.34), 0.6), 0.81);
  },
  skull(g, px) {
    contact(g, 0, 0.02, 0.5, 0.14);
    const skull = new Path2D('M-.31 -.08 Q-.44 -.29 -.28 -.39 Q0 -.49 .26 -.38 Q.39 -.27 .26 -.14 Q.16 -.1 .13 .02 L-.13 .01Z');
    const horns = new Path2D('M-.24 -.26 Q-.57 -.27 -.63 -.65 Q-.59 -.72 -.52 -.59 Q-.4 -.43 -.22 -.42Z M.22 -.29 Q.51 -.34 .60 -.71 Q.69 -.63 .57 -.41 Q.49 -.27 .25 -.22Z');
    const col = mixHex(PAL.cream, PAL.stone2, 0.28), edge = shade(col, 0.43);
    painted(g, horns, shade(col, 0.12)); line(g, horns, px, edge, 0.94);
    painted(g, skull, wash(g, -0.23, -0.4, 0.26, 0, tint(col, 0.15), shade(col, 0.22)));
    line(g, skull, px, edge, 1.1, true);
    const holes = new Path2D('M-.26 -.26 Q-.18 -.31 -.07 -.25 Q-.1 -.13 -.22 -.17Z M.08 -.25 Q.24 -.32 .24 -.22 Q.2 -.12 .13 -.17Z M-.045 -.13 L.04 -.13 L.032 -.04 L-.025 -.04Z');
    painted(g, holes, shade(col, 0.52));
  },
  lizard(g, px, t) {
    g.translate(Math.sin(t * 0.55) * 0.45, 0);
    contact(g, 0, 0, 0.49, 0.09, 0.25);
    const col = mixHex(PAL.sage, PAL.gold, 0.19), edge = shade(col, 0.49);
    const limbs = new Path2D('M-.2 -.14 L-.32 -.04 L-.44 -.03 M.18 -.13 L.28 -.02 L.40 -.03 M-.15 -.2 L-.27 -.32 L-.33 -.29 M.15 -.21 L.28 -.31 L.36 -.29');
    line(g, limbs, px, alpha(edge, 0.86), 1.28);
    const body = new Path2D('M-.67 -.24 Q-.52 -.1 -.28 -.17 Q-.07 -.36 .24 -.25 Q.29 -.34 .44 -.27 Q.58 -.20 .51 -.14 Q.4 -.08 .26 -.16 Q-.02 -.05 -.28 -.12 Q-.62 -.08 -.67 -.24Z');
    painted(g, body, wash(g, -.19, -.31, .25, -.075, tint(col, 0.25), shade(col, 0.22)));
    line(g, body, px, alpha(edge, 0.75), 0.91);
    g.fillStyle = edge; g.beginPath(); g.arc(0.40, -0.229, Math.max(0.025, px * 0.55), 0, TAU); g.fill();
    const spine = new Path2D('M-.18 -.20 Q0 -.265 .21 -.205'); line(g, spine, px, tint(col, 0.35), 0.77);
  },
  fishhole(g, px, t) {
    const ice = new Path2D(); ice.ellipse(0.12, -0.018, 0.55, 0.23, -0.1, 0, TAU);
    const water = new Path2D(); water.ellipse(0.12, -0.03, 0.4, 0.15, -0.1, 0, TAU);
    painted(g, ice, H('#d9f0f8')); line(g, ice, px, H('#879eae'), 0.91);
    painted(g, water, wash(g, -0.1, -0.18, 0.25, 0.12, PAL.waterDeep, shade(PAL.water, 0.44)));
    const tug = Math.max(0, Math.sin(t * 0.9)) * 0.13;
    const pole = new Path2D(); pole.moveTo(-0.79, -0.48); pole.quadraticCurveTo(-0.48, -1.23, -0.02, -1.11 - tug);
    line(g, pole, px, PAL.woodDark, 1.35);
    const cord = new Path2D(); cord.moveTo(-0.02, -1.11 - tug); cord.quadraticCurveTo(0.13, -0.55, 0.15, -0.065);
    line(g, cord, px, alpha(PAL.woodDark, 0.7), 0.77);
    contact(g, -0.99, 0, 0.38, 0.16);
    box3(g, -1.08, 0, 0.46, 0.30, 0.2, PAL.wood2, px);
    const jacket = new Path2D('M-1.31 -.38 Q-1.37 -.69 -1.16 -.87 Q-.91 -.93 -.85 -.70 L-.72 -.54 Q-.73 -.45 -.84 -.45 L-.98 -.51 Q-.97 -.37 -1.04 -.30Z');
    const hood = new Path2D('M-1.29 -.83 Q-1.4 -1.22 -1.14 -1.25 Q-.92 -1.25 -.88 -1.07 L-.94 -.87 Q-1.06 -.75 -1.29 -.83Z');
    painted(g, jacket, wash(g, -1.28, -0.89, -0.79, -0.30, tint(PAL.coral, 0.18), shade(PAL.coral, 0.34)));
    line(g, jacket, px, shade(PAL.coral, 0.52), 1.25, true);
    painted(g, hood, wash(g, -1.3, -1.22, -0.89, -0.81, tint(PAL.coral, 0.21), shade(PAL.coral, 0.27)));
    line(g, hood, px, shade(PAL.coral, 0.52), 1.15);
    const face = new Path2D(); face.ellipse(-1.04, -1.01, 0.106, 0.125, 0.18, 0, TAU);
    painted(g, face, PAL.skin);
    g.fillStyle = PAL.ink; g.beginPath(); g.arc(-0.995, -1.017, Math.max(px * 0.56, 0.022), 0, TAU); g.fill();
    const boots = new Path2D('M-1.05 -.34 Q-.78 -.33 -.84 -.08 L-.66 -.07 Q-.57 -.02 -.67 .02 L-.97 .01 L-.99 -.21Z');
    painted(g, boots, PAL.woodDark);
  },
  gull(g, px, t) {
    const rise = Math.sin(t * 2.2) * 0.19;
    const wings = new Path2D();
    wings.moveTo(-0.06, -3.32);
    wings.quadraticCurveTo(-0.18, -3.52 - rise, -0.56, -3.38 - rise);
    wings.quadraticCurveTo(-0.29, -3.32 - rise, -0.16, -3.19);
    wings.quadraticCurveTo(0.11, -3.48 - rise, 0.43, -3.42 - rise);
    wings.quadraticCurveTo(0.16, -3.32 - rise, 0.08, -3.16);
    wings.closePath();
    const plumage = H('#ecedf1');
    painted(g, wings, wash(g, -0.44, -3.6, 0.3, -3.1, tint(plumage, 0.3), shade(plumage, 0.27)));
    line(g, wings, px, alpha(shade(plumage, 0.59), 0.73), 0.88);
    const body = new Path2D(); body.ellipse(0.02, -3.23, 0.17, 0.065, -0.13, 0, TAU);
    painted(g, body, plumage);
    painted(g, polygon([[0.14, -3.27], [0.29, -3.25], [0.14, -3.21]]), PAL.mustard);
  },
};
